// Forecast entities, subscriptions and the slots the card shows.
import { WeatherEntityFeature } from './const.js';

// Second steps offered for auto-rotate, on top of whole minutes.
export const AUTO_ROTATE_SECONDS = [0, 5, 10, 15, 30];

/** Entity that provides the daily or hourly forecast. */
export function forecastEntityId(config, type) {
  const { daily_entity, hourly_entity } = config.forecast || {};
  return (type === 'hourly' ? hourly_entity : daily_entity) || config.entity;
}

/** Whether an entity's state says it provides daily or hourly forecasts. */
export function supportsForecast(stateObj, type) {
  if (!stateObj || !stateObj.attributes) {
    return false;
  }
  const feature = type === 'hourly'
    ? WeatherEntityFeature.FORECAST_HOURLY
    : WeatherEntityFeature.FORECAST_DAILY;
  return (stateObj.attributes.supported_features & feature) !== 0;
}

/**
 * Auto-rotate interval in milliseconds: `auto_rotate` minutes (0-60) plus
 * `auto_rotate_seconds` (0, 5, 10, 15 or 30). 0 means off.
 */
export function autoRotateMs({ auto_rotate, auto_rotate_seconds } = {}) {
  const minutes = Math.min(60, Math.max(0, parseInt(auto_rotate, 10) || 0));
  const seconds = parseInt(auto_rotate_seconds, 10);
  const validSeconds = AUTO_ROTATE_SECONDS.includes(seconds) ? seconds : 0;
  return (minutes * 60 + validSeconds) * 1000;
}

/**
 * The forecast slots on screen: past slots dropped when autoscroll is on, then
 * limited to the number of columns that fit.
 */
export function visibleSlots(forecasts, { autoscroll, type, count }) {
  let slots = forecasts || [];
  if (autoscroll) {
    const cutoff = (type === 'hourly' ? 1 : 24) * 60 * 60 * 1000;
    const now = Date.now();
    slots = slots.filter((item) => now - new Date(item.datetime).getTime() <= cutoff);
  }
  return slots.slice(0, count);
}

/**
 * The live forecast subscriptions of one card, at most one per forecast type,
 * with the last forecast each one sent. `onForecast(type, forecast)` is called
 * when a forecast arrives that differs from the previous one.
 */
export class ForecastSubscriptions {
  constructor(onForecast) {
    this.onForecast = onForecast;
    this.active = {};
    this.cache = {};
    this.unsupportedKey = null;
  }

  /** Forecast types that are subscribed. */
  get types() {
    return Object.keys(this.active);
  }

  /** Last forecast received for a type that is still subscribed. */
  latest(type) {
    return this.cache[type];
  }

  /**
   * Open the subscriptions for the `needed` types and close the rest,
   * including any whose forecast entity changed.
   * @param {object} connection - Home Assistant websocket connection
   * @param {string[]} needed - forecast types
   * @param {(type: string) => string} entityIdOf
   * @param {(type: string) => boolean} supports
   */
  sync(connection, needed, entityIdOf, supports) {
    for (const type of this.types) {
      if (!needed.includes(type) || this.active[type].entityId !== entityIdOf(type)) {
        this.close(type);
      }
    }
    for (const type of needed) {
      if (!this.active[type]) {
        this.open(connection, type, entityIdOf(type), supports(type));
      }
    }
  }

  open(connection, type, entityId, supported) {
    if (!supported) {
      // Every state update retries; report the problem once.
      const key = `${entityId}|${type}`;
      if (this.unsupportedKey !== key) {
        this.unsupportedKey = key;
        console.error(`Weather entity "${entityId}" does not support ${type} forecasts.`);
      }
      return;
    }

    const callback = (event) => {
      const forecast = event.forecast || [];
      // Weather integrations frequently re-push an identical forecast on every
      // entity state write. Skip the redundant redraw so low-power clients don't
      // fall behind the websocket stream — Home Assistant drops the connection
      // once its outbound queue reaches 4096 pending messages.
      const signature = JSON.stringify(forecast);
      const subscription = this.active[type];
      if (!subscription || signature === subscription.signature) {
        return;
      }
      subscription.signature = signature;
      this.cache[type] = forecast;
      this.onForecast(type, forecast);
    };

    // A fresh subscription has no signature, so its first payload always renders.
    this.active[type] = {
      entityId,
      signature: null,
      unsubscribe: connection.subscribeMessage(callback, {
        type: 'weather/subscribe_forecast',
        forecast_type: type,
        entity_id: entityId,
      }),
    };
  }

  close(type) {
    const subscription = this.active[type];
    if (!subscription) {
      return;
    }
    Promise.resolve(subscription.unsubscribe)
      .then((unsub) => { if (typeof unsub === 'function') unsub(); })
      .catch(() => {});
    delete this.active[type];
    // The cached payload stops updating once unsubscribed, so drop it.
    delete this.cache[type];
  }

  closeAll() {
    this.types.forEach((type) => this.close(type));
  }
}

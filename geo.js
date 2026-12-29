(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.CampusGeo = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var EARTH_RADIUS_METERS = 6371000;
  var PI = Math.PI;
  var GCJ_A = 6378245.0;
  var GCJ_EE = 0.00669342162296594323;

  function toRad(deg) {
    return (deg * PI) / 180.0;
  }

  function isOutOfChina(lat, lng) {
    return lng < 72.004 || lng > 137.8347 || lat < 0.8293 || lat > 55.8271;
  }

  function transformLat(x, y) {
    var ret =
      -100.0 +
      2.0 * x +
      3.0 * y +
      0.2 * y * y +
      0.1 * x * y +
      0.2 * Math.sqrt(Math.abs(x));
    ret += ((20.0 * Math.sin(6.0 * x * PI) + 20.0 * Math.sin(2.0 * x * PI)) * 2.0) / 3.0;
    ret += ((20.0 * Math.sin(y * PI) + 40.0 * Math.sin((y / 3.0) * PI)) * 2.0) / 3.0;
    ret += ((160.0 * Math.sin((y / 12.0) * PI) + 320.0 * Math.sin((y * PI) / 30.0)) * 2.0) / 3.0;
    return ret;
  }

  function transformLng(x, y) {
    var ret =
      300.0 +
      x +
      2.0 * y +
      0.1 * x * x +
      0.1 * x * y +
      0.1 * Math.sqrt(Math.abs(x));
    ret += ((20.0 * Math.sin(6.0 * x * PI) + 20.0 * Math.sin(2.0 * x * PI)) * 2.0) / 3.0;
    ret += ((20.0 * Math.sin(x * PI) + 40.0 * Math.sin((x / 3.0) * PI)) * 2.0) / 3.0;
    ret += ((150.0 * Math.sin((x / 12.0) * PI) + 300.0 * Math.sin((x / 30.0) * PI)) * 2.0) / 3.0;
    return ret;
  }

  function wgs84ToGcj02(lat, lng) {
    if (isOutOfChina(lat, lng)) {
      return { lat: lat, lng: lng };
    }
    var dLat = transformLat(lng - 105.0, lat - 35.0);
    var dLng = transformLng(lng - 105.0, lat - 35.0);
    var radLat = toRad(lat);
    var magic = Math.sin(radLat);
    magic = 1 - GCJ_EE * magic * magic;
    var sqrtMagic = Math.sqrt(magic);
    dLat = (dLat * 180.0) / (((GCJ_A * (1 - GCJ_EE)) / (magic * sqrtMagic)) * PI);
    dLng = (dLng * 180.0) / ((GCJ_A / sqrtMagic) * Math.cos(radLat) * PI);
    return {
      lat: lat + dLat,
      lng: lng + dLng
    };
  }

  function haversineDistanceMeters(lat1, lng1, lat2, lng2) {
    var dLat = toRad(lat2 - lat1);
    var dLng = toRad(lng2 - lng1);
    var a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    var c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return EARTH_RADIUS_METERS * c;
  }

  function normalizeCoordSystem(cs) {
    return String(cs || 'WGS84').toUpperCase() === 'GCJ02' ? 'GCJ02' : 'WGS84';
  }

  function evaluateGeofence(userWgsLat, userWgsLng, fence) {
    var targetLat = Number(fence.lat);
    var targetLng = Number(fence.lng);
    var radiusMeters = Number(fence.radiusMeters);
    var coordSystem = normalizeCoordSystem(fence.coordSystem);

    var userWgs = { lat: Number(userWgsLat), lng: Number(userWgsLng) };
    var userGcj = wgs84ToGcj02(userWgs.lat, userWgs.lng);

    var comparePoint = coordSystem === 'GCJ02' ? userGcj : userWgs;
    var distanceMeters = haversineDistanceMeters(
      comparePoint.lat,
      comparePoint.lng,
      targetLat,
      targetLng
    );

    return {
      allowed: distanceMeters <= radiusMeters,
      distanceMeters: distanceMeters,
      radiusMeters: radiusMeters,
      userWgs: userWgs,
      userGcj: userGcj,
      coordSystem: coordSystem
    };
  }

  function formatDistance(meters) {
    if (!isFinite(meters) || meters < 0) return '--';
    if (meters < 1000) {
      return Math.round(meters) + ' 米';
    }
    return (meters / 1000).toFixed(2) + ' 公里';
  }

  return {
    isOutOfChina: isOutOfChina,
    wgs84ToGcj02: wgs84ToGcj02,
    haversineDistanceMeters: haversineDistanceMeters,
    evaluateGeofence: evaluateGeofence,
    formatDistance: formatDistance,
    normalizeCoordSystem: normalizeCoordSystem
  };
});

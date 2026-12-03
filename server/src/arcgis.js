// Verify the signed-in account and read facility values from our configured GIS service.
import { HttpError } from './errors.js';
import { describeFacility, changedAttributes } from './facility-record.js';

function locationFromGeometry(geometry) {
  if (!geometry) return 'Not available';
  const points = Number.isFinite(geometry.x) && Number.isFinite(geometry.y)
    ? [[geometry.x, geometry.y]]
    : (geometry.rings ?? geometry.paths ?? [geometry.points ?? []]).flat();
  let minLongitude = Infinity, maxLongitude = -Infinity;
  let minLatitude = Infinity, maxLatitude = -Infinity;
  for (const point of points) {
    if (!Array.isArray(point) || !Number.isFinite(point[0]) || !Number.isFinite(point[1])) continue;
    minLongitude = Math.min(minLongitude, point[0]);
    maxLongitude = Math.max(maxLongitude, point[0]);
    minLatitude = Math.min(minLatitude, point[1]);
    maxLatitude = Math.max(maxLatitude, point[1]);
  }
  if (!Number.isFinite(minLongitude)) return 'Not available';
  const longitude = (minLongitude + maxLongitude) / 2;
  const latitude = (minLatitude + maxLatitude) / 2;
  if (longitude < -180 || longitude > 180 || latitude < -90 || latitude > 90) return 'Not available';
  return `Approx. ${latitude.toFixed(5)}, ${longitude.toFixed(5)} (lat, lon)`;
}

export function createArcgis(config, request = fetch) {
  async function read(url, token, parameters = {}) {
    let response;
    try {
      response = await request(url, {
        method: 'POST',
        headers: { Referer: config.appOrigin },
        body: new URLSearchParams({ f: 'json', ...parameters, token }),
        signal: AbortSignal.timeout(15000),
      });
    } catch {
      throw new HttpError(503, 'ArcGIS could not be reached. Try again.');
    }
    if (!response.ok) throw new HttpError(503, 'ArcGIS is temporarily unavailable.');
    const data = await response.json();
    if (data.error) {
      if ([401, 498, 499].includes(data.error.code)) {
        throw new HttpError(401, 'Your ArcGIS session expired. Sign in again.');
      }
      if (data.error.code === 403) throw new HttpError(403, 'This account cannot access the facility service.');
      throw new HttpError(502, 'ArcGIS could not verify this request.');
    }
    return data;
  }

  async function inspector(token) {
    const user = await read('https://www.arcgis.com/sharing/rest/community/self', token);
    if (!user.username || !user.orgId) throw new HttpError(401, 'Sign in with your UMBC ArcGIS account.');
    if (user.orgId !== config.orgId) throw new HttpError(403, 'Inspections require a UMBC organization account.');
    return { username: user.username, name: user.fullName || user.username, orgId: user.orgId };
  }

  async function memberUsername(username, token) {
    const profile = await read('https://www.arcgis.com/sharing/rest/community/users/' + encodeURIComponent(username), token);
    if (profile.orgId !== config.orgId || profile.username?.toLowerCase() !== username.toLowerCase()) {
      throw new HttpError(404, 'Could not find that username in the UMBC ArcGIS organization.');
    }
    return profile.username;
  }

  async function facilityLayer(token) {
    let url = config.layerUrl.replace(/\/$/, '');
    if (/\/FeatureServer$/i.test(url)) {
      const service = await read(url, token);
      const layers = service.layers ?? [];
      const layer = layers.find((item) => item.name.toLowerCase().includes('bmp_database'))
        ?? (layers.length === 1 ? layers[0] : null);
      if (!layer) throw new HttpError(503, 'Configure the BMP sublayer URL on the server.');
      url += `/${layer.id}`;
    }
    const metadata = await read(url, token);
    const normalize = (value) => value.toLowerCase().replace(/[^a-z0-9]/g, '');
    function field(names, required = false) {
      for (const name of names.filter(Boolean)) {
        const match = metadata.fields?.find((item) =>
          normalize(item.name) === normalize(name) || normalize(item.alias || '') === normalize(name));
        if (match) return match.name;
      }
      if (required) throw new HttpError(503, 'A required BMP field is missing from the service.');
      return null;
    }
    const id = field([config.idField, 'MS4__BMP_ID', 'MS4 BMP ID'], true);
    const name = field([config.nameField, 'BMP_Name', 'BMP Name'], true);
    const tag = field([config.assetTagField, 'Asset_Tag', 'Asset Tag', 'AssetTag']);
    const type = field([config.typeField, 'Facility_T']);
    const swm = field([config.trackingField, 'SWM_Tracki']);
    const location = field([config.locationField, 'Location', 'Facility Location', 'Site Address',
      'Address', 'Longitude, Latitude', 'Latitude, Longitude']);
    // Field names come from service metadata; values are escaped before forming SQL.
    if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(id)) throw new HttpError(503, 'Unsupported BMP ID field name.');
    return { url, metadata, id, name, tag, type, swm, location };
  }

  async function listFacilities(token) {
    const { url, metadata, id, name } = await facilityLayer(token);
    const query = url + '/query';
    const { objectIds } = await read(query, token, { where: '1=1', returnIdsOnly: 'true' });
    if (!Array.isArray(objectIds)) throw new HttpError(502, 'ArcGIS did not return the facility list.');
    const rows = [];
    const batchSize = Math.max(1, Math.min(metadata.maxRecordCount || 100, 100));
    for (let start = 0; start < objectIds.length; start += batchSize) {
      const data = await read(query, token, { objectIds: objectIds.slice(start, start + batchSize).join(','),
        outFields: [id, name].join(','), returnGeometry: 'false' });
      if (!Array.isArray(data.features) || data.exceededTransferLimit) throw new HttpError(502, 'Could not load the complete facility list.');
      for (const { attributes } of data.features) {
        const bmpId = String(attributes[id] ?? '').trim();
        if (bmpId) rows.push({ bmpId, bmpName: String(attributes[name] ?? '').trim() });
      }
    }
    return rows.sort((a, b) => a.bmpId.localeCompare(b.bmpId));
  }

  async function lookup(bmpId, token) {
    const { url, metadata, id, name, tag, type, swm, location } = await facilityLayer(token);
    const data = await read(`${url}/query`, token, {
      where: `${id} = '${bmpId.replace(/'/g, "''")}'`,
      outFields: '*', returnGeometry: 'true', outSR: '4326', resultRecordCount: '2',
    });
    if (!data.features?.length) throw new HttpError(404, 'This BMP no longer exists or is not accessible.');
    if (data.features.length !== 1 || data.exceededTransferLimit) {
      throw new HttpError(409, 'This BMP ID is not unique. Ask the GIS team to check it.');
    }
    const attributes = data.features[0].attributes;
    const value = (key) => key && attributes[key] != null ? String(attributes[key]).trim() || null : null;
    const record = {
      source: url,
      globalId: value(metadata.globalIdField),
      snapshot: {
        bmpId: value(id), bmpName: value(name) || 'Not available', assetTag: value(tag),
        type: value(type) || 'Not available', trackingNumber: value(swm) || 'Not available',
        location: value(location) || locationFromGeometry(data.features[0].geometry),
      },
    };
    return { record, metadata, attributes, id, name, tag, type, swm };
  }
  async function facility(bmpId, token) {
    return (await lookup(bmpId, token)).record;
  }
  async function facilityRecord(bmpId, token) {
    return describeFacility(await lookup(bmpId, token), config);
  }
  async function updateFacility(bmpId, token, edit) {
    const found = await lookup(bmpId, token);
    const current = describeFacility(found, config);
    const attributes = changedAttributes(current, edit);
    const oid = found.metadata.objectIdField;
    attributes[oid] = found.attributes[oid];
    const result = await read(found.record.source + '/updateFeatures', token, {
      features: JSON.stringify([{ attributes }]), rollbackOnFailure: 'true',
    });
    const saved = result.updateResults?.[0];
    if (!saved?.success) {
      const code = saved?.error?.code;
      if ([403, 1007].includes(code)) throw new HttpError(403, 'ArcGIS denied editing access to this facility.');
      throw new HttpError(422, 'ArcGIS did not accept the edit. Reload the record and check its field values and GIS editing permissions.');
    }
  }
  return { inspector, memberUsername, facility, listFacilities, facilityRecord, updateFacility };
}

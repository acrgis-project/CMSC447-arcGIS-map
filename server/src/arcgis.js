// Verify the signed-in account and read facility values from our configured GIS service.
import { HttpError } from './errors.js';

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

  async function facility(bmpId, token) {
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
    // Field names come from service metadata; values are escaped before forming SQL.
    if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(id)) throw new HttpError(503, 'Unsupported BMP ID field name.');
    const data = await read(`${url}/query`, token, {
      where: `${id} = '${bmpId.replace(/'/g, "''")}'`,
      outFields: '*', returnGeometry: 'false', resultRecordCount: '2',
    });
    if (!data.features?.length) throw new HttpError(404, 'This BMP no longer exists or is not accessible.');
    if (data.features.length !== 1 || data.exceededTransferLimit) {
      throw new HttpError(409, 'This BMP ID is not unique. Ask the GIS team to check it.');
    }
    const attributes = data.features[0].attributes;
    const value = (key) => key && attributes[key] != null ? String(attributes[key]).trim() || null : null;
    return {
      source: url,
      globalId: value(metadata.globalIdField),
      snapshot: {
        bmpId: value(id), bmpName: value(name) || 'Not available', assetTag: value(tag),
        type: value(type) || 'Not available', trackingNumber: value(swm) || 'Not available',
      },
    };
  }
  return { inspector, facility };
}

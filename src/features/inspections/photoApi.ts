import { inspectionToken, InspectionApiError } from './inspectionApi';

export type InspectionPhoto = {
  id: string;
  inspectionId: string;
  name: string;
  contentType: string;
  size: number;
  createdAt: string;
};

async function photoRequest(inspectionId: string, path = '', options: RequestInit = {}) {
  const token = await inspectionToken();
  let response: Response;
  try {
    response = await fetch(`/api/inspections/${inspectionId}/photos${path}`, {
      ...options,
      headers: { ...options.headers, Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(60000),
    });
  } catch {
    throw new Error('Could not reach the photo server. Try again.');
  }
  if (!response.ok) {
    const result = await response.json().catch(() => null);
    throw new InspectionApiError(result?.message || 'Could not load or upload the photo.');
  }
  return response;
}

export async function listPhotos(inspectionId: string): Promise<InspectionPhoto[]> {
  return (await (await photoRequest(inspectionId)).json()).photos;
}

export async function uploadPhoto(inspectionId: string, file: File): Promise<InspectionPhoto> {
  return (await (await photoRequest(inspectionId, '', {
    method: 'POST',
    headers: { 'Content-Type': file.type, 'X-File-Name': encodeURIComponent(file.name) },
    body: file,
  })).json()).photo;
}

export async function photoBlobUrl(inspectionId: string, photoId: string): Promise<string> {
  const response = await photoRequest(inspectionId, `/${photoId}`);
  return URL.createObjectURL(await response.blob());
}

/**
 * Address of a starter build's picture. `v` changes when the pictures are retaken, so a browser that kept the old ones
 * (they used to be kept for a week) fetches the new ones.
 */
export const buildPicture = (id: string): string => `/builds-img/${id}.jpg?v=dusk`;

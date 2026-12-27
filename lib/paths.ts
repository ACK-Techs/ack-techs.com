export const ackSiteUrl = 'https://www.ack-techs.com';

export function ackPath(pathname = '/') {
  return pathname.startsWith('/') ? pathname : `/${pathname}`;
}

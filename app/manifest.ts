import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Zoomology',
    short_name: 'Zoomology',
    description: 'A daily biology numbers game by Mostafa Khalifa.',
    start_url: '/',
    display: 'standalone',
    background_color: '#fcf9f4',
    theme_color: '#fcf9f4',
    icons: [
      { src: '/android-icon-144x144.png', sizes: '144x144', type: 'image/png' },
      { src: '/android-icon-192x192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icons/icon-310.png', sizes: '310x310', type: 'image/png' },
    ],
  };
}

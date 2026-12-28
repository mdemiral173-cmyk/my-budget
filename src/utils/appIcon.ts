export const MY_BUDGET_ICON_KEY = 'my_budget_icon';

export interface PresetAppIcon {
  id: 'icon-1' | 'icon-2';
  label: string;
  src512: string;
  src192: string;
}

export const PRESET_APP_ICONS: PresetAppIcon[] = [
  {
    id: 'icon-1',
    label: 'Simge 1',
    src512: '/icons/icon-1.png',
    src192: '/icons/icon-1-192.png',
  },
  {
    id: 'icon-2',
    label: 'Simge 2',
    src512: '/icons/icon-2.png',
    src192: '/icons/icon-2-192.png',
  },
];

let activeManifestBlobUrl: string | null = null;

export function getSavedIconChoice(): string | null {
  try {
    return localStorage.getItem(MY_BUDGET_ICON_KEY);
  } catch {
    return null;
  }
}

export function saveIconChoice(choice: string): void {
  try {
    localStorage.setItem(MY_BUDGET_ICON_KEY, choice);
  } catch {
    // Ignore storage quota issues
  }
}

export function resolveIconUrls(choice: string | null): {
  previewSrc: string;
  src192: string;
  src512: string;
  isCustom: boolean;
} {
  if (!choice) {
    return {
      previewSrc: '/icons/icon-1-192.png',
      src192: '/icons/icon-1-192.png',
      src512: '/icons/icon-1.png',
      isCustom: false,
    };
  }

  const preset = PRESET_APP_ICONS.find((p) => p.id === choice);
  if (preset) {
    return {
      previewSrc: preset.src192,
      src192: preset.src192,
      src512: preset.src512,
      isCustom: false,
    };
  }

  if (choice.startsWith('data:image/')) {
    return {
      previewSrc: choice,
      src192: choice,
      src512: choice,
      isCustom: true,
    };
  }

  return {
    previewSrc: '/icons/icon-1-192.png',
    src192: '/icons/icon-1-192.png',
    src512: '/icons/icon-1.png',
    isCustom: false,
  };
}

function toAbsoluteUrl(src: string): string {
  if (src.startsWith('data:') || src.startsWith('http://') || src.startsWith('https://')) {
    return src;
  }
  try {
    return new URL(src, window.location.origin).href;
  } catch {
    return src;
  }
}

/**
 * Updates <link rel="icon">, <link rel="apple-touch-icon">, and dynamically replaces
 * <link rel="manifest"> with a fresh Blob URL pointing to the selected icon.
 */
export function applyAppIconToDocument(choice: string | null, theme: 'dark' | 'light' = 'dark'): void {
  if (typeof document === 'undefined') return;
  const resolved = resolveIconUrls(choice);

  // 1. Update all favicon <link rel="icon"> tags (or create one if missing)
  const iconLinks = document.querySelectorAll<HTMLLinkElement>('link[rel="icon"]');
  if (iconLinks.length > 0) {
    iconLinks.forEach((link) => {
      link.href = resolved.src192;
      link.type = 'image/png';
    });
  } else {
    const link = document.createElement('link');
    link.rel = 'icon';
    link.type = 'image/png';
    link.href = resolved.src192;
    document.head.appendChild(link);
  }

  // 2. Update <link rel="apple-touch-icon">
  let appleLink = document.querySelector<HTMLLinkElement>('link[rel="apple-touch-icon"]');
  if (!appleLink) {
    appleLink = document.createElement('link');
    appleLink.rel = 'apple-touch-icon';
    document.head.appendChild(appleLink);
  }
  appleLink.href = resolved.src192;

  // 3. Build dynamic manifest.json Blob URL so "Add to Home Screen" uses the active icon
  try {
    const origin = window.location.origin;
    const manifestObj = {
      name: 'My Budget',
      short_name: 'My Budget',
      description:
        'My Budget — Çevrimdışı çalışan, dinamik şemalı kişisel gelir-gider, bütçe ve kredi kartı takip uygulaması.',
      start_url: `${origin}/`,
      scope: `${origin}/`,
      display: 'standalone',
      orientation: 'portrait',
      theme_color: theme === 'dark' ? '#0F171A' : '#F3F6F5',
      background_color: theme === 'dark' ? '#0F171A' : '#F3F6F5',
      lang: 'tr',
      icons: resolved.isCustom
        ? [
            {
              src: resolved.src512,
              sizes: '256x256',
              type: 'image/png',
              purpose: 'any maskable',
            },
          ]
        : [
            {
              src: toAbsoluteUrl(resolved.src192),
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any maskable',
            },
            {
              src: toAbsoluteUrl(resolved.src512),
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any maskable',
            },
          ],
    };

    const blob = new Blob([JSON.stringify(manifestObj)], { type: 'application/manifest+json' });
    const nextBlobUrl = URL.createObjectURL(blob);

    let manifestLink = document.querySelector<HTMLLinkElement>('link[rel="manifest"]');
    if (!manifestLink) {
      manifestLink = document.createElement('link');
      manifestLink.rel = 'manifest';
      document.head.appendChild(manifestLink);
    }
    manifestLink.href = nextBlobUrl;

    if (activeManifestBlobUrl) {
      URL.revokeObjectURL(activeManifestBlobUrl);
    }
    activeManifestBlobUrl = nextBlobUrl;
  } catch {
    // Keep static /manifest.json if Blob URL creation is unavailable
  }
}

/**
 * Center-crops any uploaded gallery image to a 256x256 square PNG data URL using Canvas
 */
export function cropImageToSquareDataUrl(file: File, targetSize = 256): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Görsel okunamadı.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Geçerli bir görsel dosyası seçin.'));
      img.onload = () => {
        const side = Math.min(img.naturalWidth, img.naturalHeight);
        const sx = Math.floor((img.naturalWidth - side) / 2);
        const sy = Math.floor((img.naturalHeight - side) / 2);

        const canvas = document.createElement('canvas');
        canvas.width = targetSize;
        canvas.height = targetSize;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas desteklenmiyor.'));
          return;
        }
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, sx, sy, side, side, 0, 0, targetSize, targetSize);
        resolve(canvas.toDataURL('image/png', 0.92));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_BASE_URL?: string;
  readonly VITE_DEMO_ADMIN_USER?: string;
  readonly VITE_DEMO_ADMIN_PASS?: string;
  readonly VITE_DEMO_STAFF_USER?: string;
  readonly VITE_DEMO_STAFF_PASS?: string;
  readonly VITE_DEMO_VIEWER_USER?: string;
  readonly VITE_DEMO_VIEWER_PASS?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_QORE_REST_URL?: string;
  readonly VITE_QORE_EVM_RPC_URL?: string;
  /** Public base URL used in shared verification links and QR codes, e.g. https://credora-tau.vercel.app */
  readonly VITE_PUBLIC_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

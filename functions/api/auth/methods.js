import { authCapabilities, portalJson } from '../../_lib/auth.js';

// The public checkout explanation needs the same methods as the portal, not a
// user's identity. No cookies, account lookup, or session creation are needed.
export function onRequestGet({ env }) {
  return portalJson({ authCapabilities: authCapabilities(env) });
}

export function onRequest() {
  return portalJson({ error: 'method_not_allowed' }, 405);
}

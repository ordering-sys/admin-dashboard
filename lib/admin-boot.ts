/*
 * The dashboard's saved theme and sidebar state, applied before the first paint.
 *
 * AdminShell reads them from localStorage, which only happens after hydration, so the first
 * paint used to be dark with an open sidebar and then jump. ADMIN_BOOT_SCRIPT runs inline in
 * <head> and puts the saved values on <html> (data-admin-theme, data-admin-sidebar); the
 * stylesheet honours those as well as the workspace's own attributes, and AdminShell keeps
 * them in sync afterwards. The sign-in pages always stay dark (they are .admin-auth).
 */

export const ADMIN_THEME_KEY = 'cafe-admin-theme'
export const ADMIN_SIDEBAR_KEY = 'cafe-admin-sidebar'
/** Accent colour chosen in the top bar (lib/admin-accent.ts); kept per device, like the theme. */
export const ADMIN_ACCENT_KEY = 'cafe-admin-accent'

export const ADMIN_BOOT_SCRIPT = `(function(){try{var d=document.documentElement,s=window.localStorage;d.setAttribute("data-admin-theme",s.getItem("${ADMIN_THEME_KEY}")==="light"?"light":"dark");d.setAttribute("data-admin-sidebar",s.getItem("${ADMIN_SIDEBAR_KEY}")==="collapsed"?"collapsed":"expanded");var a=s.getItem("${ADMIN_ACCENT_KEY}"),c=/^custom:(#[0-9a-f]{6}),(#[0-9a-f]{6})$/i.exec(a||"");if(c){d.style.setProperty("--custom-d",c[1]);d.style.setProperty("--custom-l",c[2]);d.setAttribute("data-admin-accent","custom")}else if(a&&/^[a-z]{2,12}$/.test(a))d.setAttribute("data-admin-accent",a)}catch(e){}})()`

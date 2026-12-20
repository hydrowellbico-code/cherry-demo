import { BASE } from "@/lib/base";

/**
 * Inline <head> script, runs before theme.js: routes the Shopify AJAX calls (cart, Section Rendering API,
 * product JSON, predictive search) to the in-browser backend (queued until it is loaded), disables checkout
 * and keeps POST forms (newsletter, localization, cart note) from hitting the static host.
 */
export const shimHeadScript = `(function(){
var B=${JSON.stringify(BASE)};window.__BASE=B;
var orig=window.fetch.bind(window),resolve,ready=new Promise(function(r){resolve=r});window.__shimResolve=resolve;
function strip(p){if(B&&p.indexOf(B)===0)p=p.slice(B.length);return p||"/";}
function local(u){try{var url=new URL(u instanceof Request?u.url:String(u),location.href);if(url.origin!==location.origin)return false;var p=strip(url.pathname);
return /^\\/cart(\\.js|\\.json|\\/)/.test(p)||/^\\/products\\/[^\\/]+\\.js$/.test(p)||p.indexOf("/search/suggest")===0||url.searchParams.has("section_id")||url.searchParams.has("sections");}catch(e){return false;}}
window.fetch=function(u,o){if(!local(u))return orig(u,o);return ready.then(function(h){return h(u,o).then(function(r){return r||orig(u,o);});});};
var MSG="Portfolio demo: checkout disabled.";
document.addEventListener("click",function(e){var t=e.target&&e.target.closest&&e.target.closest('[name="checkout"],.ppc-checkout,a[href*="/checkout"],.shopify-payment-button__button,[data-checkout]');if(!t)return;e.preventDefault();e.stopImmediatePropagation();alert(MSG);},true);
document.addEventListener("submit",function(e){var f=e.target;if(e.submitter&&e.submitter.name==="checkout"){e.preventDefault();e.stopImmediatePropagation();alert(MSG);}},true);
window.addEventListener("submit",function(e){if(e.defaultPrevented)return;var f=e.target;if(!f||(f.getAttribute("method")||"get").toLowerCase()!=="post")return;e.preventDefault();var a=strip(new URL(f.getAttribute("action")||location.pathname,location.href).pathname);if(/^\\/cart\\/?$/.test(a))location.href=B+"/cart/";});
})();`;

import { onMounted, onUnmounted, ref } from "vue";

const storageKey = "objectdata:google-maps-consent";
const eventName = "objectdata:map-consent";
const enabled = ref(false);
let initialized = false;

/** Consent is opt-in and shared between map islands for this browser tab. */
export function useMapConsent() {
  const ready = ref(false);
  function setEnabled(value: boolean) {
    enabled.value = value;
    try {
      sessionStorage.setItem(storageKey, value ? "yes" : "no");
    } catch {
      /* Memory-only when storage is unavailable. */
    }
    window.dispatchEvent(new CustomEvent(eventName, { detail: value }));
  }
  function receive(event: Event) {
    enabled.value = (event as CustomEvent).detail === true;
  }
  onMounted(() => {
    if (!initialized) {
      try {
        enabled.value = sessionStorage.getItem(storageKey) === "yes";
      } catch {
        /* Default remains disabled. */
      }
      initialized = true;
    }
    ready.value = true;
    window.addEventListener(eventName, receive);
  });
  onUnmounted(() => window.removeEventListener(eventName, receive));
  return { enabled, ready, setEnabled };
}

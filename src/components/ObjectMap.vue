<script setup lang="ts">
import { computed } from "vue";
import type { Locale } from "../i18n/config";
import { translate } from "../i18n/messages";
import { useMapConsent } from "../lib/useMapConsent";
const props = withDefaults(
  defineProps<{
    src: string;
    title: string;
    locale: Locale;
    compact?: boolean;
  }>(),
  { compact: false },
);
const t = computed(() => translate(props.locale).common);
const { enabled, ready, setEnabled } = useMapConsent();
</script>

<template>
  <div class="object-map" :class="{ compact }">
    <iframe
      v-if="enabled"
      :src="src"
      :title="title"
      width="100%"
      :height="compact ? 180 : 350"
      loading="lazy"
      referrerpolicy="no-referrer-when-downgrade"
      allowfullscreen
    ></iframe>
    <button
      v-else
      class="map-placeholder"
      type="button"
      :disabled="!ready"
      :aria-label="t.activateMaps"
      @click="setEnabled(true)"
    >
      <span class="map-consent-hint">
        <img
          src="/icons/map-consent.svg"
          width="100"
          height="100"
          alt=""
          aria-hidden="true"
        />
        <span class="map-consent-hint-text">{{ t.mapDetailNotice }}</span>
      </span>
    </button>
    <noscript v-if="!compact">{{ t.mapNoScript }}</noscript>
  </div>
</template>

<style scoped>
.object-map {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-width: 0;
}
iframe {
  display: block;
  border: 0;
  flex: 1;
  min-height: 350px;
  width: 100%;
}
.map-placeholder {
  position: relative;
  flex: 1;
  display: block;
  width: 100%;
  min-height: 350px;
  padding: 0;
  border: 0;
  color: #fff;
  background: #999;
  cursor: pointer;
  font: inherit;
  text-align: center;
}
.map-consent-hint {
  position: absolute;
  display: block;
  width: 250px;
  height: 250px;
  top: 50%;
  left: 50%;
  margin-top: -125px;
  margin-left: -125px;
  padding: 10px;
  text-align: center;
}
.map-consent-hint img {
  display: inline-block;
}
.map-consent-hint-text {
  display: block;
  margin-top: 10px;
}
.map-consent-note {
  padding: 15px;
  background: #fff;
  font-size: 12px;
}
p {
  margin: 0;
}
a {
  color: inherit;
  text-decoration: underline;
}
.map-disable {
  background: none;
  border: 0;
  color: inherit;
  text-decoration: underline;
  cursor: pointer;
  padding: 0;
}
.compact {
  width: 240px;
  max-width: 100%;
}
.compact iframe,
.compact .map-placeholder {
  min-height: 180px;
}
</style>

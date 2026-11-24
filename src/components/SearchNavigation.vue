<script setup lang="ts">
import { defaultObjectType, type ObjectType } from "../lib/objectTypes";
import { translate } from "../i18n/messages";
import { computed } from "vue";
import { objectSearchUrl } from "../lib/search";
import { useObjectSearch } from "../lib/useObjectSearch";
import { defaultLocale, type Locale } from "../i18n/config";
const props = withDefaults(
  defineProps<{
    objectId: string;
    title: string;
    locale?: Locale;
    type?: ObjectType;
  }>(),
  { locale: defaultLocale, type: defaultObjectType },
);
const t = computed(() => translate(props.locale).search);
const common = computed(() => translate(props.locale).common);
const { matches, params, ready, backUrl, loading, error, load } =
  useObjectSearch(false, props.locale, props.type);
const index = computed(() =>
  matches.value.findIndex((object) => object.id === props.objectId),
);
const previous = computed(() =>
  index.value > 0 ? matches.value[index.value - 1] : undefined,
);
const next = computed(() =>
  index.value >= 0 ? matches.value[index.value + 1] : undefined,
);
</script>

<template>
  <div class="detail-heading padding-top-large">
    <div class="box headline">
      <h1>{{ title }}</h1>
      <nav
        class="text-right kwec-detail-pagination"
        :aria-label="t.searchNavigation"
      >
        <button
          v-if="error"
          type="button"
          class="btn btn-default"
          @click="load"
        >
          {{ common.retry }}
        </button>
        <ul v-else class="pagination" :aria-busy="!ready || loading">
          <li :class="{ disabled: !previous }">
            <a
              v-if="previous"
              :href="
                objectSearchUrl(previous.id, params, props.locale, props.type)
              "
              :title="previous.name"
              :aria-label="t.previousPage"
              ><i class="icon-arrow-left" aria-hidden="true"></i></a
            ><span v-else aria-hidden="true"
              ><i class="icon-arrow-left"></i
            ></span>
          </li>
          <li>
            <span>{{
              ready && !loading && index >= 0
                ? `${index + 1} / ${matches.length}`
                : "– / –"
            }}</span>
          </li>
          <li :class="{ disabled: !next }">
            <a
              v-if="next"
              :href="objectSearchUrl(next.id, params, props.locale, props.type)"
              :title="next.name"
              :aria-label="t.nextPage"
              ><i class="icon-arrow-right" aria-hidden="true"></i></a
            ><span v-else aria-hidden="true"
              ><i class="icon-arrow-right"></i
            ></span>
          </li>
        </ul>
      </nav>
    </div>
  </div>
  <div class="detail-services box-gray">
    <a :href="backUrl" class="btn btn-primary back-button"
      ><i class="icon-padding icon-arrow-left" aria-hidden="true"></i
      >{{ t.backToSearch }}</a
    >
  </div>
</template>

<style scoped>
h1 {
  overflow-wrap: anywhere;
}
.detail-services {
  padding: 30px;
}
.detail-heading .pagination {
  margin-bottom: 0;
}
a:focus-visible,
button:focus-visible {
  outline: 2px solid currentColor;
  outline-offset: 3px;
}
@media (max-width: 480px) {
  .detail-services {
    padding: 30px 15px;
  }
  .back-button {
    max-width: 100%;
    white-space: normal;
  }
}
</style>

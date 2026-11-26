import {
  defaultObjectType,
  objectSources,
  type ObjectType,
} from "./objectTypes";
import { searchPath } from "../i18n/paths";
import { translate } from "../i18n/messages";
import { computed, onMounted, onUnmounted, reactive, ref, watch } from "vue";
import {
  filterObjects,
  searchParams,
  parsePage,
  PAGE_SIZE,
  filterKeys,
  emptyCriteria,
  validAreaRange,
  validDistances,
  readSort,
  sortObjects,
  type SortState,
  type SortKey,
  type SearchObject,
} from "./search";

import { defaultLocale, type Locale } from "../i18n/config";

/** Shared search state for the search form and detail navigation. */
export function useObjectSearch(
  syncUrl = false,
  locale: Locale = defaultLocale,
  type: ObjectType = defaultObjectType,
) {
  const criteria = reactive(emptyCriteria());
  const appliedCriteria = reactive(emptyCriteria());
  const sorting = reactive<SortState>({ key: null, direction: "asc" });
  const objects = ref<SearchObject[]>([]);
  const loading = ref(false);
  const error = ref("");
  const ready = ref(false);
  const requestedPage = ref(1);
  const loaded = ref(false);
  let restoring = false;
  const controller = new AbortController();
  const active = computed(
    () => searchParams(new URLSearchParams(appliedCriteria)).size > 0,
  );
  const matches = computed(() =>
    sortObjects(filterObjects(objects.value, appliedCriteria), sorting, locale),
  );
  const pageCount = computed(() =>
    Math.max(1, Math.ceil(matches.value.length / PAGE_SIZE)),
  );
  const page = computed(() =>
    loaded.value
      ? Math.min(requestedPage.value, pageCount.value)
      : requestedPage.value,
  );
  const pagedMatches = computed(() =>
    matches.value.slice((page.value - 1) * PAGE_SIZE, page.value * PAGE_SIZE),
  );
  const params = computed(() => {
    const result = searchParams(new URLSearchParams(appliedCriteria));
    if (sorting.key) {
      result.set("sort", sorting.key);
      result.set("order", sorting.direction);
    }
    if (page.value > 1) result.set("page", String(page.value));
    return result;
  });
  const backUrl = computed(
    () =>
      `${searchPath(locale, type)}${params.value.size ? `?${params.value}` : ""}`,
  );

  function restore() {
    restoring = true;
    const url = new URL(location.href);
    for (const key of filterKeys) {
      criteria[key] = url.searchParams.get(key) ?? "";
    }
    Object.assign(appliedCriteria, criteria);
    Object.assign(sorting, readSort(url.searchParams));
    requestedPage.value = parsePage(url.searchParams.get("page"));
    restoring = false;
  }

  async function load() {
    loading.value = true;
    error.value = "";
    try {
      const response = await fetch(objectSources[type], {
        signal: controller.signal,
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      objects.value = await response.json();
      loaded.value = true;
    } catch {
      if (!controller.signal.aborted)
        error.value = translate(locale).search.loadError;
    } finally {
      loading.value = false;
    }
  }

  watch(
    appliedCriteria,
    () => {
      if (!restoring) requestedPage.value = 1;
    },
    { flush: "sync" },
  );

  watch(params, () => {
    if (!syncUrl || !ready.value) return;
    const url = new URL(location.href);
    for (const key of [...filterKeys, "page", "sort", "order"]) {
      const value = params.value.get(key);
      if (value) url.searchParams.set(key, value);
      else url.searchParams.delete(key);
    }
    url.searchParams.delete("fromSearch");
    history.replaceState(history.state, "", url);
  });

  onMounted(() => {
    restore();
    ready.value = true;
    window.addEventListener("popstate", restore);
    void load();
  });
  onUnmounted(() => {
    controller.abort();
    window.removeEventListener("popstate", restore);
  });

  const invalidArea = computed(() => !validAreaRange(appliedCriteria));
  const invalidDistance = computed(() => !validDistances(appliedCriteria));
  function submit() {
    Object.assign(appliedCriteria, criteria);
    requestedPage.value = 1;
  }
  function reset() {
    Object.assign(criteria, emptyCriteria());
    Object.assign(appliedCriteria, criteria);
    Object.assign(sorting, { key: null, direction: "asc" });
    requestedPage.value = 1;
  }
  function goToPage(value: number) {
    requestedPage.value = Math.max(1, Math.min(value, pageCount.value));
  }
  function changeSort(key: SortKey) {
    if (sorting.key !== key) Object.assign(sorting, { key, direction: "asc" });
    else if (sorting.direction === "asc") sorting.direction = "desc";
    else Object.assign(sorting, { key: null, direction: "asc" });
    requestedPage.value = 1;
  }
  return {
    criteria,
    sorting,
    changeSort,
    objects,
    loading,
    error,
    ready,
    params,
    active,
    matches,
    backUrl,
    load,
    reset,
    page,
    pageCount,
    pagedMatches,
    goToPage,
    submit,
    invalidArea,
    invalidDistance,
  };
}

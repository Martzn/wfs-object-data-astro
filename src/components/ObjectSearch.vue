<script setup lang="ts">
import { computed, useId } from "vue";

import { useMapConsent } from "../lib/useMapConsent";
import SearchSelect from "./SearchSelect.vue";
import { defaultLocale, type Locale } from "../i18n/config";
import { searchPath } from "../i18n/paths";
import {
  defaultObjectType,
  objectTypes,
  type ObjectType,
} from "../lib/objectTypes";
import { translate } from "../i18n/messages";
import {
  objectSearchUrl,
  PAGE_SIZE,
  searchParams,
  type SortKey,
} from "../lib/search";
import { useObjectSearch } from "../lib/useObjectSearch";

const props = withDefaults(
  defineProps<{ locale?: Locale; type?: ObjectType }>(),
  { locale: defaultLocale, type: defaultObjectType },
);
const t = computed(() => translate(props.locale).search);
const common = computed(() => translate(props.locale).common);
const mapToggleId = `map-toggle-${useId()}`;
const {
  enabled: mapsEnabled,
  ready: mapConsentReady,
  setEnabled: setMapsEnabled,
} = useMapConsent();

const {
  criteria,
  sorting,
  changeSort,
  objects,
  loading,
  error,
  ready,
  params,
  matches,
  load,
  reset,
  page,
  pageCount,
  pagedMatches,
  goToPage,
  submit,
  invalidArea,
  invalidDistance,
} = useObjectSearch(true, props.locale, props.type);

const columns = computed(() => [
  { key: "name" as const, label: t.value.name },
  { key: "city" as const, label: t.value.city },
  { key: "district" as const, label: t.value.district },
  { key: "totalArea" as const, label: t.value.totalArea },
]);
function sortLabel(key: SortKey, label: string) {
  return sorting.key !== key
    ? t.value.sortAscending(label)
    : sorting.direction === "asc"
      ? t.value.sortDescending(label)
      : t.value.clearSort(label);
}

function sectionUrl(type: ObjectType) {
  const filters = searchParams(params.value);
  return `${searchPath(props.locale, type)}${filters.size ? `?${filters}` : ""}`;
}

function options(key: "district" | "municipality" | "location" | "ownership") {
  const records =
    key === "municipality" && criteria.district
      ? objects.value.filter((object) => object.district === criteria.district)
      : objects.value;
  const values = records.map((object) =>
    key === "location"
      ? object.details.locationCategory
      : key === "ownership"
        ? object.details.ownershipCategory
        : object[key],
  );
  return [...new Set([...values, criteria[key]])]
    .filter(
      (value): value is string => typeof value === "string" && value.length > 0,
    )
    .sort((a, b) => a.localeCompare(b, props.locale));
}

const districts = computed(() => options("district"));
const municipalities = computed(() => options("municipality"));
const locations = computed(() => options("location"));
const owners = computed(() => options("ownership"));

function distanceOptions(current: string) {
  const values = ["2", "5", "10", "20", "50"];
  if (current && /^\d+(?:[.,]\d+)?$/.test(current) && !values.includes(current))
    values.push(current);
  return values.map((value) => ({
    value,
    label: t.value.distanceOption(value),
  }));
}

function changeDistrict(value: string) {
  criteria.district = value;
  criteria.municipality = "";
}

function pageUrl(number: number) {
  const context = new URLSearchParams(params.value);
  if (number > 1) context.set("page", String(number));
  else context.delete("page");
  return `${searchPath(props.locale, props.type)}${context.size ? `?${context}` : ""}`;
}
</script>

<template>
  <nav :aria-label="t.objectTypes">
    <ul class="nav nav-tabs big-tabs">
      <li
        v-for="type in objectTypes"
        :key="type"
        :class="{ active: type === props.type }"
      >
        <a
          :href="sectionUrl(type)"
          :aria-current="type === props.type ? 'page' : undefined"
        >
          {{ t.types[type] }}
        </a>
      </li>
    </ul>
  </nav>
  <section class="object-search">
    <form role="search" @submit.prevent="submit" @reset.prevent="reset">
      <fieldset :disabled="!ready || loading || !!error">
        <legend class="sr-only">{{ t.searchTitle }}</legend>
        <div class="fields">
          <label class="query">
            <span class="sr-only">{{ t.query }}</span>
            <input
              v-model="criteria.q"
              class="form-control"
              type="search"
              name="q"
              :placeholder="t.queryPlaceholder"
            />
          </label>
          <SearchSelect
            :model-value="criteria.district"
            @update:model-value="changeDistrict"
            name="district"
            :label="t.district"
            :placeholder="t.allDistricts"
            :options="districts"
          />
          <SearchSelect
            v-model="criteria.municipality"
            name="municipality"
            :label="t.municipality"
            :placeholder="t.allMunicipalities"
            :options="municipalities"
          />
          <label
            ><span class="sr-only">{{ t.minArea }}</span>
            <input
              v-model="criteria.minArea"
              class="form-control"
              type="number"
              min="0"
              step="any"
              name="minArea"
              :placeholder="t.minArea"
            />
          </label>
          <label
            ><span class="sr-only">{{ t.maxArea }}</span>
            <input
              v-model="criteria.maxArea"
              class="form-control"
              type="number"
              min="0"
              step="any"
              name="maxArea"
              :placeholder="t.maxArea"
            />
          </label>
          <SearchSelect
            v-model="criteria.location"
            name="location"
            :label="t.location"
            :placeholder="t.allLocations"
            :options="locations"
          />
          <SearchSelect
            v-model="criteria.ownership"
            name="ownership"
            :label="t.ownership"
            :placeholder="t.allOwnerships"
            :options="owners"
          />
          <SearchSelect
            v-model="criteria.maxMotorwayKm"
            name="maxMotorwayKm"
            :label="t.maxMotorwayKm"
            :placeholder="t.maxMotorwayKm"
            :options="distanceOptions(criteria.maxMotorwayKm)"
          />
          <SearchSelect
            v-model="criteria.maxAirportKm"
            name="maxAirportKm"
            :label="t.maxAirportKm"
            :placeholder="t.maxAirportKm"
            :options="distanceOptions(criteria.maxAirportKm)"
          />
        </div>
        <div class="search-actions">
          <button type="submit" class="btn btn-default kwec-filter-submit">
            {{ t.submit }}
          </button>
          <button
            type="reset"
            class="no-style icon-spinner11 icon-padding-right"
          >
            <span>{{ t.reset }}</span>
          </button>
        </div>
      </fieldset>
    </form>
    <div class="box box-white map-activation">
      <div class="kwec-filter-toggle clearfix">
        <input
          :id="mapToggleId"
          class="tgl tgl-light"
          type="checkbox"
          :aria-label="common.activateMaps"
          :checked="mapsEnabled"
          :disabled="!mapConsentReady"
          @change="setMapsEnabled(($event.target as HTMLInputElement).checked)"
        />
        <label class="tgl-btn" :for="mapToggleId" :title="common.toggleMaps"
          ><span class="sr-only">{{ common.activateMaps }}</span></label
        >
        <div class="kwec-filter-toggle-label">
          <strong>{{ common.activateMaps }}</strong>
        </div>
        <small class="text-gray"
          >{{ common.mapSwitchLabel }}
          <a
            :href="common.mapPrivacyUrl"
            class="primary"
            target="_blank"
            rel="noopener noreferrer"
            >{{ common.mapPrivacy }}</a>.</small
        >
      </div>
    </div>
    <p role="status" aria-live="polite">
      <template v-if="error">{{ error }}</template>
      <template v-else-if="!ready || loading">{{ t.loading }}</template>
      <template v-else-if="invalidArea">{{ t.invalidArea }}</template>
      <template v-else-if="invalidDistance">{{ t.invalidDistance }}</template>
      <template v-else-if="matches.length">{{
        t.resultSummary(
          matches.length,
          (page - 1) * PAGE_SIZE + 1,
          Math.min(page * PAGE_SIZE, matches.length),
        )
      }}</template>
      <template v-else>{{ t.noResults }}</template>
    </p>
    <button v-if="error" type="button" @click="load">{{ common.retry }}</button>
    <div
      v-if="ready && !loading && !error && !invalidArea && !invalidDistance"
      class="results-scroll"
      tabindex="0"
      :aria-label="t.results"
    >
      <table class="resultTable" :aria-label="t.results">
        <thead>
          <tr>
            <th
              v-for="column in columns"
              :key="column.key"
              scope="col"
              :aria-sort="
                sorting.key === column.key
                  ? sorting.direction === 'asc'
                    ? 'ascending'
                    : 'descending'
                  : 'none'
              "
            >
              <button
                type="button"
                class="sort-heading"
                :aria-label="sortLabel(column.key, column.label)"
                @click="changeSort(column.key)"
              >
                {{ column.label }}
                <span
                  class="sort-icon"
                  :class="
                    sorting.key === column.key ? sorting.direction : 'unsorted'
                  "
                  aria-hidden="true"
                ></span>
              </button>
            </th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="object in pagedMatches" :key="object.id">
            <td>
              <a
                :href="
                  objectSearchUrl(object.id, params, props.locale, props.type)
                "
                class="kwec-icon-link kwec-list-element-detail"
              >
                {{ object.name }}&nbsp;
              </a>
            </td>
            <td>{{ object.address.city || "–" }}</td>
            <td>{{ object.district || "–" }}</td>
            <td>
              {{
                object.details.totalAreaM2 === null
                  ? "–"
                  : `${object.details.totalAreaM2.toLocaleString(props.locale)} m²`
              }}
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <nav
      v-if="
        ready &&
        !loading &&
        !error &&
        !invalidArea &&
        !invalidDistance &&
        pageCount > 1
      "
      class="pagination"
      :aria-label="t.resultPages"
    >
      <a
        v-if="page > 1"
        :href="pageUrl(1)"
        @click.prevent="goToPage(1)"
        :aria-label="t.firstPage"
        >&laquo;</a
      >
      <a
        v-if="page > 1"
        :href="pageUrl(page - 1)"
        @click.prevent="goToPage(page - 1)"
        :aria-label="t.previousPage"
        >&#8249;</a
      >
      <a
        v-for="number in pageCount"
        :key="number"
        :href="pageUrl(number)"
        @click.prevent="goToPage(number)"
        :class="{ active: number === page }"
        :aria-current="number === page ? 'page' : undefined"
        >{{ number }}</a
      >
      <a
        v-if="page < pageCount"
        :href="pageUrl(page + 1)"
        @click.prevent="goToPage(page + 1)"
        :aria-label="t.nextPage"
        >&#8250;</a
      >
      <a
        v-if="page < pageCount"
        :href="pageUrl(pageCount)"
        @click.prevent="goToPage(pageCount)"
        :aria-label="t.lastPage"
        >&raquo;</a
      >
    </nav>
  </section>
</template>

<style scoped>
.object-search {
  background: #fff;
  padding: var(--space-default);
  color: var(--text-color);
}
.pagination {
  margin-top: var(--space-default);
  text-align: center;

  a {
    display: inline-block;
    margin: 0 2px;
    cursor: pointer;
    padding: 3px 4px;

    &.active {
      background: var(--primary-color);
      color: #fff;
    }
  }
}

button:disabled {
  opacity: 0.4;
  cursor: default;
}
fieldset {
  padding: 0;
  margin: 0;
  border: 0;
  min-width: 0;
}
.map-activation {
  margin: 20px 0;
}
.map-activation .tgl {
  display: block;
  position: absolute;
  opacity: 0;
  width: 1px;
  height: 1px;
}
.map-activation .tgl:focus-visible + .tgl-btn {
  outline: 2px solid var(--primary-color);
  outline-offset: 3px;
}
.fields {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 30px;
}
label {
  display: block;
  min-width: 0;
  margin: 0;
}
.form-control {
  height: 40px;
  border-radius: 0;
  box-shadow: none;
  border-color: #e1e1e1;
}
.search-actions {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 15px;
  margin: 30px 0;
}
.search-actions .no-style {
  color: var(--text-color);
}
.results-scroll {
  overflow-x: auto;
}
@media (max-width: 991px) {
  .fields {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
@media (max-width: 575px) {
  .fields {
    grid-template-columns: minmax(0, 1fr);
    gap: 20px;
  }
}
.sort-heading {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.sort-icon::before {
  font-family: "icomoon";
  content: "\e935";
}
.sort-icon.unsorted {
  opacity: 0.5;
}
.sort-icon.asc::before {
  content: "\e93f";
}
.sort-icon.desc::before {
  content: "\e940";
}
.resultTable {
  width: 100%;
  border: none;
  margin: 0;
  padding: 0;
  border-collapse: collapse;
  border-spacing: 0;

  tr {
    padding: 0;
    margin: 0;
    background: #fff;
  }

  tr:nth-of-type(even) {
    background-color: var(--background-color);
  }

  th {
    text-align: left;
    padding: 16px var(--space-default);
    background: var(--primary-color);
    color: #fff;
    font-weight: 400;
  }

  td {
    padding: 8px var(--space-default);
  }

  a {
    color: inherit;
    text-underline-offset: 3px;
  }
  a:hover {
    color: var(--primary-color);
    text-decoration: none;
  }
  a:focus-visible {
    outline: 3px solid var(--primary-color);
    outline-offset: 3px;
  }
}
</style>

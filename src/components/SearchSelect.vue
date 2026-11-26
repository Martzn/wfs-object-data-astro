<script setup lang="ts">
defineProps<{
  modelValue: string;
  name: string;
  label: string;
  placeholder: string;
  options: (string | { value: string; label: string })[];
}>();
const emit = defineEmits<{ "update:modelValue": [value: string] }>();
</script>
<template>
  <label>
    <span class="sr-only">{{ label }}</span>
    <span class="selectric-wrapper">
      <select
        class="form-control"
        :name="name"
        :value="modelValue"
        @change="
          emit('update:modelValue', ($event.target as HTMLSelectElement).value)
        "
      >
        <option value="">{{ placeholder }}</option>
        <option
          v-for="option in options"
          :key="typeof option === 'string' ? option : option.value"
          :value="typeof option === 'string' ? option : option.value"
        >
          {{ typeof option === "string" ? option : option.label }}
        </option>
      </select>
    </span>
  </label>
</template>
<style scoped>
label,
.selectric-wrapper {
  display: block;
  width: 100%;
  margin: 0;
  min-width: 0;
}
select {
  appearance: none;
  height: 40px;
  padding-right: 50px;
  border: 1px solid #e1e1e1;
  border-radius: 0;
  box-shadow: none;
  cursor: pointer;
  text-overflow: ellipsis;
}
.selectric-wrapper:focus-within {
  outline: 2px solid var(--primary-color);
  outline-offset: 2px;
}
</style>

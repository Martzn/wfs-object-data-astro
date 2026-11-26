export default {
  sortAscending: (label: string) => `${label}: sort ascending`,
  sortDescending: (label: string) => `${label}: sort descending`,
  clearSort: (label: string) => `${label}: clear sorting`,

  maxMotorwayKm: "Distance to motorway (maximum)",
  maxAirportKm: "Distance to airport (maximum)",
  distanceOption: (value: string) => `≤ ${value} km`,
  invalidDistance: "Please enter valid maximum distances of 0 km or more.",

  municipality: "Municipality",
  allMunicipalities: "All municipalities",
  location: "Location",
  allLocations: "All locations",
  ownership: "Ownership category",
  allOwnerships: "All ownership categories",
  minArea: "Total area m² (min)",
  maxArea: "Total area m² (max)",
  submit: "SEARCH",
  invalidArea:
    "Please enter a valid area range: the minimum must not exceed the maximum.",
  firstPage: "First page",
  previousPage: "Previous page",
  nextPage: "Next page",
  lastPage: "Last page",

  totalArea: "Total area",
  researchTools: "Further Research Tools",
  companies: "Companies",
  introductions: {
    areas: {
      title: "Tourism Areas",
      available: (count: number) =>
        `${count} ${count === 1 ? "available tourism area" : "available tourism areas"}`,
      description:
        "Information on tourism areas is maintained locally by the responsible economic development agencies of the municipalities and districts, as well as by Saxony Trade & Invest. Each tourism area has a comprehensive profile with contact details.",
    },
    properties: {
      title: "Tourism Properties",
      available: (count: number) =>
        `${count} ${count === 1 ? "available tourism property" : "available tourism properties"}`,
      description:
        "Information on tourism properties is maintained locally by the responsible economic development agencies of the municipalities and districts, as well as by Saxony Trade & Invest. Each tourism property has a comprehensive profile with contact details.",
    },
  },

  objectTypes: "Property type",
  types: { areas: "Areas", properties: "Properties" },
  searchTitle: "Search properties",
  query: "Search term",
  queryPlaceholder: "Name, town or postal code",
  category: "Property category",
  district: "District",
  allDistricts: "All districts",
  reset: "Reset",
  loading: "Loading properties …",
  searchPrompt: "Enter a search term or select a filter.",
  noResults: "No results. Please change your search term or filters.",
  results: "Search results",
  name: "Name",
  city: "Gemeinde/Ort",
  resultPages: "Result pages",
  searchNavigation: "Search result navigation",
  backToSearch: "back to search results",
  loadError: "The properties could not be loaded. Please try again.",
  noScript: "JavaScript must be enabled to use the property search.",
  resultSummary: (count: number, first: number, last: number) =>
    `${count} ${count === 1 ? "property" : "properties"} found · Results ${first}–${last}`,
};

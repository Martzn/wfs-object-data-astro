export default {
  sortAscending: (label: string) => `${label}: aufsteigend sortieren`,
  sortDescending: (label: string) => `${label}: absteigend sortieren`,
  clearSort: (label: string) => `${label}: Sortierung aufheben`,

  maxMotorwayKm: "Entfernung zur Autobahn (maximal)",
  maxAirportKm: "Entfernung zum Flughafen (maximal)",
  distanceOption: (value: string) => `≤ ${value} km`,
  invalidDistance: "Bitte geben Sie gültige maximale Entfernungen ab 0 km an.",

  municipality: "Gemeinde",
  allMunicipalities: "Alle Gemeinden",
  location: "Lage",
  allLocations: "Alle Lagen",
  ownership: "Eigentumskategorie",
  allOwnerships: "Alle Eigentumskategorien",
  minArea: "Gesamtfläche m² (min)",
  maxArea: "Gesamtfläche m² (max)",
  submit: "SUCHEN",
  invalidArea:
    "Bitte geben Sie einen gültigen Flächenbereich an: Minimum darf nicht größer als Maximum sein.",
  firstPage: "Erste Seite",
  previousPage: "Vorherige Seite",
  nextPage: "Nächste Seite",
  lastPage: "Letzte Seite",

  totalArea: "Gesamtfläche",
  researchTools: "Weitere Recherche-Tools",
  companies: "Firmen",
  introductions: {
    areas: {
      title: "Tourismusflächen",
      available: (count: number) =>
        `${count} ${count === 1 ? "verfügbare Tourismusfläche" : "verfügbare Tourismusflächen"}`,
      description:
        "Die Informationen zu den Tourismusflächen werden dezentral durch die zuständigen regionalen Wirtschaftsförderer der Kommunen und Landratsämter sowie durch die Wirtschaftsförderung Sachsen GmbH gepflegt. Zu jeder Tourismusfläche erhalten Sie ein umfassendes Profil mit Ansprechpartnern.",
    },
    properties: {
      title: "Tourismusimmobilien",
      available: (count: number) =>
        `${count} ${count === 1 ? "verfügbare Tourismusimmobilie" : "verfügbare Tourismusimmobilien"}`,
      description:
        "Die Informationen zu den Tourismusimmobilien werden dezentral durch die zuständigen regionalen Wirtschaftsförderer der Kommunen und Landratsämter sowie durch die Wirtschaftsförderung Sachsen GmbH gepflegt. Zu jeder Tourismusimmobilie erhalten Sie ein umfassendes Profil mit Ansprechpartnern.",
    },
  },

  objectTypes: "Objektart",
  types: { areas: "Flächen", properties: "Immobilien" },
  searchTitle: "Objekte suchen",
  query: "Suchbegriff",
  queryPlaceholder: "Name, Ort oder Postleitzahl",
  category: "Objektart",
  district: "Landkreis",
  allDistricts: "Alle Landkreise",
  reset: "Zurücksetzen",
  loading: "Objekte werden geladen …",
  searchPrompt: "Bitte gib einen Suchbegriff ein oder wähle einen Filter.",
  noResults: "Keine Treffer. Bitte ändere den Suchbegriff oder die Filter.",
  results: "Suchergebnisse",
  name: "Name",
  city: "Gemeinde/Ort",
  resultPages: "Ergebnisseiten",
  searchNavigation: "Navigation im Suchergebnis",
  backToSearch: "zurück zu den Suchergebnissen",
  loadError:
    "Die Objekte konnten nicht geladen werden. Bitte versuche es erneut.",
  noScript: "JavaScript muss aktiviert sein, um die Objektsuche zu verwenden.",
  resultSummary: (count: number, first: number, last: number) =>
    `${count} ${count === 1 ? "Objekt" : "Objekte"} gefunden · Treffer ${first}–${last}`,
};

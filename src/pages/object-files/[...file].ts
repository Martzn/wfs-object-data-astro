import type { APIRoute, GetStaticPaths } from "astro";
import { getObjects } from "../../lib/objects";
import { objectTypes } from "../../lib/objectTypes";
import { downloadObjectFile } from "../../lib/objectFiles";
import type { ObjectFile } from "../../types/objects";

export const prerender = true;
export const getStaticPaths = (async () => {
  const datasets = await Promise.all(
    objectTypes.map((type) => getObjects(type)),
  );
  const files = new Map<string, ObjectFile>();
  for (const records of datasets)
    for (const record of records)
      for (const file of record.files) files.set(file.url, file);
  return [...files.values()].map((file) => ({
    params: {
      file: decodeURIComponent(file.url.slice("/object-files/".length)),
    },
    props: { file },
  }));
}) satisfies GetStaticPaths;

export const GET: APIRoute = async ({ props }) => {
  const file = props.file as ObjectFile;
  const bytes = await downloadObjectFile(file.key);
  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": file.mimeType,
      "X-Content-Type-Options": "nosniff",
      "Content-Disposition": `${file.kind === "document" ? "attachment" : "inline"}; filename="${file.key}"; filename*=UTF-8''${encodeURIComponent(file.name).replace(/'/g, "%27")}`,
    },
  });
};

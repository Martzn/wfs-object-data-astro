import type { APIRoute, GetStaticPaths } from "astro";
import { getObjects } from "../lib/objects";
import { objectTypes, type ObjectType } from "../lib/objectTypes";

export const prerender = true;
export const getStaticPaths = (() =>
  objectTypes.map((type) => ({
    params: { type },
    props: { type },
  }))) satisfies GetStaticPaths;

export const GET: APIRoute = async ({ props }) => {
  const records = await getObjects(props.type as ObjectType);
  return new Response(JSON.stringify(records), {
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
};

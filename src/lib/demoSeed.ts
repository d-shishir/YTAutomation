import { useProjectStore } from "../store/useProjectStore";

const DEMO_SCRIPT = `Title: A Journey Through Time

[00:00:00]
It began long ago, when the earth was just a barren wasteland. Nothing but fire and rock stretched across the horizon.

[00:00:05]
Over millions of years, water eventually cooled the surface, forming the first vast oceans.

[00:00:10]
Life, complex and beautiful, emerged from the depths, taking countless forms as it crawled onto the land.`;

export async function injectDemoProject() {
  const { createProject } = useProjectStore.getState();
  const id = await createProject("Demo Project: Evolution", DEMO_SCRIPT);
  return id;
}

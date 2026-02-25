import Dexie, { type Table } from "dexie";
import type { Project, Scene, Asset, Run } from "../types";

export class YTAutomationDB extends Dexie {
  projects!: Table<Project, string>;
  scenes!: Table<Scene, string>;
  assets!: Table<Asset, string>;
  runs!: Table<Run, string>;

  constructor() {
    super("YTAutomationDB");
    
    // Define tables and indexes
    this.version(1).stores({
      projects: "id, createdAt",
      scenes: "id, projectId, index", // index on projectId for fast lookups
      assets: "id, sceneId, type, status, isPrimary", // index on sceneId and isPrimary
      runs: "id, projectId, startedAt"
    });
  }
}

export const db = new YTAutomationDB();

// Configuration of the MikroORM CLI, which runs the compiled file in `dist/`.
// The app itself loads its entities from each context module instead.
// The event log is an entity of the kit, so no file of the app has it.
import { StoredEventEntity } from "@jsisques/nestjs-kit/mikro-orm";
import { loadConfig } from "@/core/config/load-config";
import { mikroOrmOptions } from "./mikro-orm.options";

export default {
  ...mikroOrmOptions(loadConfig(process.env).databaseUrl),
  entities: ["dist/contexts/**/*.entity.js", StoredEventEntity],
  entitiesTs: ["src/contexts/**/*.entity.ts", StoredEventEntity],
};

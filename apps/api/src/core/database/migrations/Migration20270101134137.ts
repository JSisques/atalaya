import { Migration } from "@mikro-orm/migrations";

export class Migration20270101134137 extends Migration {
  override name = "Migration20270101134137";

  override up(): void | Promise<void> {
    this.addSql(
      `create table "tracked_repository" ("id" bigint not null, "active" boolean not null, "created_at" timestamptz not null, "version" int not null, primary key ("id"));`,
    );
  }

  override down(): void | Promise<void> {
    this.addSql(`drop table if exists "tracked_repository" cascade;`);
  }
}

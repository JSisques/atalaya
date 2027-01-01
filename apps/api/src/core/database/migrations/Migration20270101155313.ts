import { Migration } from "@mikro-orm/migrations";

export class Migration20270101155313 extends Migration {
  override name = "Migration20270101155313";

  override up(): void | Promise<void> {
    this.addSql(
      `create table "tracked_repository" ("id" uuid not null, "external_id" varchar(255) not null, "active" boolean not null, "created_at" timestamptz not null, "version" int not null, primary key ("id"));`,
    );
    this.addSql(
      `alter table "tracked_repository" add constraint "tracked_repository_external_id_unique" unique ("external_id");`,
    );
  }

  override down(): void | Promise<void> {
    this.addSql(`drop table if exists "tracked_repository" cascade;`);
  }
}

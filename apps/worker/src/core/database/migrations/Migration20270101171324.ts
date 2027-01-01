import { Migration } from "@mikro-orm/migrations";

export class Migration20270101171324 extends Migration {
  override name = "Migration20270101171324";

  override up(): void | Promise<void> {
    this.addSql(
      `create table "repository_import" ("id" uuid not null, "external_id" varchar(255) not null, "collection" varchar(255) not null, "cursor" text null, "postponed_until" timestamptz null, "completed_at" timestamptz null, "created_at" timestamptz not null, "version" int not null, primary key ("id"));`,
    );
    this.addSql(
      `alter table "repository_import" add constraint "repository_import_external_id_unique" unique ("external_id");`,
    );

    this.addSql(
      `create table "stored_events" ("position" bigserial primary key, "stream" text not null, "version" int not null, "name" text not null, "event" json not null);`,
    );
    this.addSql(
      `alter table "stored_events" add constraint "stored_events_stream_version_unique" unique ("stream", "version");`,
    );
  }

  override down(): void | Promise<void> {
    this.addSql(`drop table if exists "repository_import" cascade;`);
    this.addSql(`drop table if exists "stored_events" cascade;`);
  }
}

import { Migration } from "@mikro-orm/migrations";

export class Migration20270102115904 extends Migration {
  override name = "Migration20270102115904";

  override up(): void | Promise<void> {
    this.addSql(
      `create table "issue_creation" ("issue_id" text not null, "repository_id" text not null, "number" int not null, "title" text not null, "url" text not null, "opened_at" timestamptz not null, "status_id" text null, "status_name" text null, "created_at" timestamptz not null, primary key ("issue_id"));`,
    );

    this.addSql(
      `create table "issue_rename" ("issue_id" text not null, "title" text not null, "from_title" text not null, "renamed_at" timestamptz not null, primary key ("issue_id"));`,
    );
  }

  override down(): void | Promise<void> {
    this.addSql(`drop table if exists "issue_creation" cascade;`);
    this.addSql(`drop table if exists "issue_rename" cascade;`);
  }
}

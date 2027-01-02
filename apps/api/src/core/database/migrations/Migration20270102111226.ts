import { Migration } from "@mikro-orm/migrations";

export class Migration20270102111226 extends Migration {
  override name = "Migration20270102111226";

  override up(): void | Promise<void> {
    this.addSql(
      `create table "github_token" ("user_id" varchar(20) not null, "access_token" text not null, "refresh_token" text null, "expires_at" timestamptz null, primary key ("user_id"));`,
    );

    this.addSql(
      `create table "issue_move" ("issue_id" text not null, "status_id" text not null, "status_name" text not null, "closed_at" timestamptz null, "close_reason" text null, "moved_at" timestamptz not null, "from_status_id" text null, "from_closed_at" timestamptz null, primary key ("issue_id"));`,
    );
  }

  override down(): void | Promise<void> {
    this.addSql(`drop table if exists "github_token" cascade;`);
    this.addSql(`drop table if exists "issue_move" cascade;`);
  }
}

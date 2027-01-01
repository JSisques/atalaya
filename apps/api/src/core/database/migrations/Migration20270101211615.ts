import { Migration } from "@mikro-orm/migrations";

export class Migration20270101211615 extends Migration {
  override name = "Migration20270101211615";

  override up(): void | Promise<void> {
    this.addSql(
      `create table "session" ("token_hash" varchar(64) not null, "user_id" varchar(20) not null, "expires_at" timestamptz not null, primary key ("token_hash"));`,
    );
  }

  override down(): void | Promise<void> {
    this.addSql(`drop table if exists "session" cascade;`);
  }
}

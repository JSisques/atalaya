import { Migration } from "@mikro-orm/migrations";

export class Migration20270101212722 extends Migration {
  override name = "Migration20270101212722";

  override up(): void | Promise<void> {
    this.addSql(
      `create table "commit" ("id" text not null, "repository_id" text not null, "sha" text not null, "author" text null, "author_type" text null, "author_name" text null, "committed_at" timestamptz not null, "parents" int not null, "additions" int not null, "deletions" int not null, primary key ("id"));`,
    );

    this.addSql(
      `create table "issue" ("id" text not null, "repository_id" text not null, "number" int not null, "title" text not null, "url" text not null, "author" text null, "opened_at" timestamptz not null, "closed_at" timestamptz null, "close_reason" text null, "status_id" text null, "status_name" text null, "milestone" text null, "labels" text[] not null, "assignees" text[] not null, "parent" text null, "blocked_by" text[] not null, "pull_requests" text[] not null, "referenced_by" text[] not null, primary key ("id"));`,
    );

    this.addSql(
      `create table "pull_request" ("id" text not null, "repository_id" text not null, "number" int not null, "title" text not null, "url" text not null, "author" text null, "opened_at" timestamptz not null, "draft" boolean not null, "base_branch" text not null, "head_branch" text not null, "closed_at" timestamptz null, "merged_at" timestamptz null, "additions" int null, "deletions" int null, "milestone" text null, "labels" text[] not null, "assignees" text[] not null, "referenced_by" text[] not null, primary key ("id"));`,
    );

    this.addSql(
      `create table "release" ("id" text not null, "repository_id" text not null, "tag" text not null, "name" text null, "prerelease" boolean not null, "url" text not null, "published_at" timestamptz not null, primary key ("id"));`,
    );

    this.addSql(
      `create table "tag" ("id" text not null, "repository_id" text not null, "name" text not null, "sha" text not null, "tagged_at" timestamptz not null, primary key ("id"));`,
    );

    this.addSql(
      `create table "timeline_projection" ("id" int not null, "position" bigint not null, primary key ("id"));`,
    );
  }

  override down(): void | Promise<void> {
    this.addSql(`drop table if exists "commit" cascade;`);
    this.addSql(`drop table if exists "issue" cascade;`);
    this.addSql(`drop table if exists "pull_request" cascade;`);
    this.addSql(`drop table if exists "release" cascade;`);
    this.addSql(`drop table if exists "tag" cascade;`);
    this.addSql(`drop table if exists "timeline_projection" cascade;`);
  }
}

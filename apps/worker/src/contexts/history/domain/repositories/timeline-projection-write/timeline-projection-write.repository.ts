export const TIMELINE_PROJECTION_WRITE_REPOSITORY_TOKEN = Symbol(
  "TIMELINE_PROJECTION_WRITE_REPOSITORY_TOKEN",
);

/** The tables that are built from the timelines, one row for each one. */
export interface ITimelineProjectionWriteRepository {
  /**
   * Applies the facts stored since the last time, or all of them again when there
   * is no checkpoint.
   */
  catchUp(): Promise<void>;
}

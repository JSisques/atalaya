/** A repository of the installation. */
export interface IBoardRepository {
  id: string;
  name: string;
  url: string;
  /** Only the active ones are on the board. */
  active: boolean;
}

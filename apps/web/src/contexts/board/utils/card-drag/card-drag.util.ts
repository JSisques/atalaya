/** The `id` of a card, in the data of a drag. */
export function cardDrag(data: DataTransfer) {
  // A type of its own: a file or a text that is dragged is not a card.
  const type = "application/x-atalaya-card";

  return {
    write: (id: string) => data.setData(type, id),
    isCard: () => data.types.includes(type),
    read: () => data.getData(type),
  };
}

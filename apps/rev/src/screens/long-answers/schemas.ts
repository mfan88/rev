/**
 * Reference schemas shown under a course's long answers (Review Web 02 · Long answers, "Schema
 * card"). Packs do not carry them yet, so they live here, like the finals in home/courses.ts.
 * SE 3309: the Hotel schema every SQL and RA exercise uses, typed as in SQL exercise 3.
 */
export type Field = { name: string; type: string; note: string }
export type Entity = { name: string; fields: Field[] }
export type Schema = { title: string; entities: Entity[] }

export const SCHEMAS: Record<string, Schema> = {
  SE3309: {
    title: 'Hotel schema',
    entities: [
      {
        name: 'Hotel',
        fields: [
          { name: 'hotelNo', type: 'VARCHAR(10)', note: 'PK' },
          { name: 'hotelName', type: 'VARCHAR(100)', note: 'Hotel name' },
          { name: 'city', type: 'VARCHAR(100)', note: 'City the hotel is in' },
        ],
      },
      {
        name: 'Room',
        fields: [
          { name: 'roomNo', type: 'VARCHAR(10)', note: 'PK with hotelNo; unique within a hotel' },
          { name: 'hotelNo', type: 'VARCHAR(10)', note: 'PK with roomNo; FK → Hotel.hotelNo' },
          { name: 'type', type: 'VARCHAR(100)', note: 'Single, Double or Family' },
          { name: 'price', type: 'DECIMAL', note: 'Nightly rate' },
        ],
      },
      {
        name: 'Booking',
        fields: [
          { name: 'hotelNo', type: 'VARCHAR(10)', note: 'PK part; FK → Hotel.hotelNo' },
          { name: 'guestNo', type: 'VARCHAR(10)', note: 'PK part; FK → Guest.guestNo' },
          { name: 'dateFrom', type: 'DATE', note: 'PK part; first night' },
          { name: 'dateTo', type: 'DATE', note: 'Day the guest leaves' },
          { name: 'roomNo', type: 'VARCHAR(10)', note: 'With hotelNo, FK → Room' },
        ],
      },
      {
        name: 'Guest',
        fields: [
          { name: 'guestNo', type: 'VARCHAR(10)', note: 'PK' },
          { name: 'guestName', type: 'VARCHAR(100)', note: 'Guest name' },
          { name: 'guestAddress', type: 'VARCHAR(100)', note: 'Home address' },
        ],
      },
    ],
  },
}

/** `Room(roomNo, hotelNo, type, price)`: one line per entity, for copying into notes. */
export const entityLine = (e: Entity) => `${e.name}(${e.fields.map((f) => f.name).join(', ')})`

export const schemaText = (s: Schema) => s.entities.map(entityLine).join('\n')

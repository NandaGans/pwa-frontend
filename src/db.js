import Dexie from 'dexie'
export const db = new Dexie('sitani-db')
db.version(1).stores({
  queue: '++id, entity, op, createdAt',
  drafts: 'id, entity, updatedAt',
})

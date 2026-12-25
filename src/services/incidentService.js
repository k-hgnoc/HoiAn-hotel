import { supabase } from './supabase'

// type: equipment | supply | incident | ingredient | support. reported_by tự lấy auth.uid() ở database.
export async function createIncident({ type, roomId, title, description }) {
  const { error } = await supabase.from('incident_reports').insert({
    type,
    room_id: roomId || null,
    title: title.trim(),
    description: description?.trim() || null,
  })
  if (error) throw error
}

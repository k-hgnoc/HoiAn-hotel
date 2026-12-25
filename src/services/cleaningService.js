import { supabase } from './supabase'

// Cập nhật phiếu vệ sinh. Khi status = 'cleaned', trigger tự đưa phòng về "Trống" và gán completed_at.
export async function setCleaningStatus(id, status, notes) {
  const patch = {}
  if (status) patch.status = status
  if (notes !== undefined) patch.notes = notes?.trim() ? notes.trim() : null
  const { data, error } = await supabase.from('room_cleaning').update(patch).eq('id', id).select('id')
  if (error) throw error
  if (!data?.length) throw new Error('Không cập nhật được phiếu vệ sinh (có thể không còn được giao cho bạn).')
}

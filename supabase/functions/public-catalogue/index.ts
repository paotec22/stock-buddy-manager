import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors'
import { createClient } from 'npm:@supabase/supabase-js@2'

const supabase = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
)

const BUCKET = 'inventory-images'
const SIGN_TTL = 60 * 60 // 1 hour
const MAX_IDS = 200

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  if (req.method !== 'GET') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 405,
    })
  }

  try {
    const url = new URL(req.url)
    const idsParam = url.searchParams.get('ids')
    const ids = (idsParam ?? '')
      .split(',')
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isInteger(n) && n > 0)
      .slice(0, MAX_IDS)

    let q = supabase
      .from('inventory list')
      .select('id, "Item Description", Price, Quantity, location, image_url, features')
      .eq('location', 'Ikeja')
      .order('Item Description', { ascending: true })

    if (ids.length > 0) q = q.in('id', ids)

    const { data, error } = await q
    if (error) throw error

    const filteredData = (data ?? []).filter(
      (i: Record<string, unknown>) =>
        typeof i.location === 'string' && i.location.toLowerCase() === 'ikeja'
    )

    const paths = filteredData
      .map((i: Record<string, unknown>) => i.image_url)
      .filter((p: unknown): p is string => typeof p === 'string' && p.length > 0 && !/^https?:\/\//.test(p))

    const urlMap: Record<string, string> = {}
    if (paths.length > 0) {
      const unique = Array.from(new Set(paths))
      const { data: signed } = await supabase.storage
        .from(BUCKET)
        .createSignedUrls(unique, SIGN_TTL)
      signed?.forEach((entry, idx) => {
        if (entry.signedUrl) urlMap[unique[idx]] = entry.signedUrl
      })
    }

    const items = filteredData.map((i: Record<string, unknown>) => {
      const img = i.image_url
      let resolvedImage: string | null = null
      if (typeof img === 'string' && img.length > 0) {
        resolvedImage = /^https?:\/\//.test(img) ? img : (urlMap[img] ?? null)
      }
      return {
        id: i.id,
        description: i['Item Description'],
        price: i.Price,
        location: i.location,
        image: resolvedImage,
        features: i.features,
      }
    })

    return new Response(JSON.stringify({ items }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=120' },
      status: 200,
    })
  } catch (e) {
    console.error('public-catalogue error:', e)
    return new Response(JSON.stringify({ error: 'Unable to load catalogue items' }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 500,
    })
  }
})

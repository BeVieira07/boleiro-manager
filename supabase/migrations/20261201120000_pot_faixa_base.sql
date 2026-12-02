-- #492: jovem da base com o potencial ainda não revelado (p.faixa = [mín, máx] em estrelas) não leva as estrelas exatas
-- ao navegador: o potencial vai como o mínimo da faixa. Os demais seguem trocados pelo valor que dá as mesmas estrelas (#121).
create or replace function privado.pot_em_faixa(jogadores jsonb) returns jsonb
  language sql immutable set search_path = ''
as $$
  select coalesce(jsonb_agg(
    case
      when jsonb_typeof(p->'faixa') = 'array' and jsonb_typeof(p->'pot') = 'number'
        then jsonb_set(p, '{pot}', to_jsonb(51 + 8 * least(5, greatest(1, (p->'faixa'->>0)::int))))
      when jsonb_typeof(p->'pot') = 'number'
        then jsonb_set(p, '{pot}', to_jsonb(51 + 8 * least(5, greatest(1, ceil(((p->>'pot')::numeric - 55) / 8)))))
      else p end
    order by o), '[]'::jsonb)
  from jsonb_array_elements(coalesce(jogadores, '[]'::jsonb)) with ordinality as x(p, o);
$$;

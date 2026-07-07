UPDATE public.schools
SET address = 'Future Generate School, Piprauli, road, Village, NaglaBeech, Uttar Pradesh 283204'
WHERE name = 'Future Generate School'
   OR name = 'Future Generate School (F.G.S)'
   OR school_code LIKE 'FGS-%';

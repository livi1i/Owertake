const websiteImages=import.meta.glob<string>('../assets/products/site-offer-*.webp',{eager:true,query:'?url',import:'default'});
const catalogImages=import.meta.glob<string>('../assets/catalog-products/*.webp',{eager:true,query:'?url',import:'default'});

export function catalogArt(slug:string) {
  return catalogImages[`../assets/catalog-products/${slug}.webp`];
}

export function catalogOfferArt(row:string|number,slug?:string) {
  const number=Number(row);
  const onsite=number>=252&&number<=258?'onsite-visit':
    number>=260&&number<=272?'onsite-1c':number>=273&&number<=277?'onsite-equipment':
    number>=278&&number<=286?'onsite-office':undefined;
  const fallback=slug??onsite;
  return websiteImages[`../assets/products/site-offer-${row}.webp`] ?? catalogArt('offer-'+row) ?? (fallback?catalogArt(fallback):undefined);
}

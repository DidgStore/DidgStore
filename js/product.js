import {trackStore} from './meta-pixel.js';
import {uiIcon,hydrateIcons} from './icons.js';
import {smartFormHtml,readSmartInputs,validateSmartInfo,smartInfoLines} from './smart-order.js?v=1';
import {CONFIG} from './config.js';
import {initDb,getProducts,getCategories,getSettings} from './db.js';
import {language,initLanguage,t} from './i18n.js';
import {esc,visualOf,artStyle,artHTML,productImageHTML,initModals,toast,cleanPhone,whatsappUrl} from './shared.js?v=8';
import {createCart,hasVariants,variantsOf,isServiceProduct,priceOf,oldPriceOf,priceText,money,monthLabel,nameOf,productPageUrl} from './shop-cart.js?v=16';
const $=id=>document.getElementById(id);
let products=[],categories=[],settings={},current=null,selectedMonths=null,selectedKind=null,qty=1;
const cartWidget=createCart({getProducts:()=>products,getSettings:()=>settings});
const local={
  ar:{back:'← المنتجات',home:'الرئيسية',products:'المنتجات',loading:'جاري تحميل تفاصيل المنتج...',notFound:'هاد المنتج ما بقاش متوفر. رجع للمتجر وشوف المنتجات الأخرى.',failed:'ما قدرناش نحمّلو تفاصيل المنتج. راجع الاتصال أو إعدادات Supabase.',duration:'اختار مدة الاشتراك',hint:'اختار المدة باش يبان الثمن ديالها',quantity:'اختار الكمية',add:'أضف للسلة',directWhatsApp:'اطلب مباشرة عبر واتساب',description:'وصف المنتج',descriptionLabel:'تفاصيل المنتج',full:'عرض الوصف الكامل',less:'إخفاء الوصف الكامل',total:'المجموع التقريبي',related:'منتجات مشابهة',browse:'جميع المنتجات ←',footer:'العودة للمتجر',note:'يمكنك إضافة المنتج إلى السلة ومراجعة الطلب قبل تأكيده. تأكد من التوفر والثمن النهائي قبل الأداء.',ask:'اسأل عن الثمن',offers:'عرض خاص من DidgStore',productBrand:'منتج من DidgStore',discount:'خصم'},
  en:{back:'← Products',home:'Home',products:'Products',loading:'Loading product details...',notFound:'This product is not currently available. Browse other products.',failed:'Unable to load product details. Check your connection or Supabase configuration.',duration:'Choose subscription duration',hint:'Select a duration to see its price',quantity:'Choose quantity',add:'Add to cart',directWhatsApp:'Order directly on WhatsApp',description:'Product description',descriptionLabel:'Product Description',full:'View Full Product Description',less:'Hide Full Product Description',total:'Estimated total',related:'Related products',browse:'All products →',footer:'Back to store',note:'Add this product to your cart and review your order before confirming. Confirm availability and final pricing before payment.',ask:'Ask for price',offers:'DIDGSTORE SPECIAL OFFER',productBrand:'DIDGSTORE PRODUCT',discount:'off'}
};
const txt=key=>local[language()][key];
const desc=(p,full)=>{if(language()==='en')return (full?p.description_en:p.short_description_en)||(full?p.description:p.short_description)||t(full?'products.detailsFallback':'products.shortFallback');return (full?p.description:p.short_description)||t(full?'products.detailsFallback':'products.shortFallback')};
const durationText=p=>language()==='en'?(p.duration_en||p.duration||''):(p.duration||'');
const categoryName=p=>{const c=categories.find(c=>c.slug===p.category_id);return c?(language()==='en'?c.name_en:c.name_ar):''};
function readMonths(){
 if(!hasVariants(current))return null;
 if(isServiceProduct(current))return selectedMonths!=null&&variantsOf(current).some(v=>v.months===selectedMonths)?selectedMonths:null;
 return selectedMonths!=null&&variantsOf(current).some(v=>v.months===selectedMonths)?selectedMonths:variantsOf(current)[0].months;
}
function updatePrice(){
  if(!current)return;
  const months=readMonths(),needsChoice=isServiceProduct(current)&&months==null;
  renderProductSmartForm();
  const price=needsChoice?0:priceOf(current,months),old=needsChoice?null:oldPriceOf(current,months);
  const onSale=old!=null&&old>price&&price>0;
  // Match Latest Offers on the homepage: featured products OR a real
  // discount on the starting price. Also highlight a discounted duration.
  const startingPrice=priceOf(current,null);
  const startingOld=oldPriceOf(current,null);
  const homepageOffer=current.featured===true || (startingOld!=null&&startingOld>startingPrice&&startingPrice>0);
  const specialOffer=homepageOffer || onSale;
  document.body.classList.toggle('didg-special-offer',specialOffer);
  $('offerBrand').textContent=txt(specialOffer?'offers':'productBrand');
  $('detailPrice').textContent=needsChoice?(language()==='en'?'Choose a package':'اختار الباقة'):price>0?money(price):txt('ask');
  $('detailOldPrice').textContent=onSale?money(old):'';
  $('detailOldPrice').hidden=!onSale;
  $('detailDiscount').textContent=onSale?`-${Math.round((old-price)/old*100)}%`:'';
  $('detailDiscount').hidden=!onSale;
  $('detailTotal').textContent=needsChoice?'—':price>0?money(price*qty):txt('ask');
  $('addToCart').disabled=needsChoice;
  $('addToCart').setAttribute('aria-disabled',String(needsChoice));
  $('orderWhatsApp').disabled=needsChoice;
  $('orderWhatsApp').setAttribute('aria-disabled',String(needsChoice));
  $('qtyValue').textContent=qty;
  document.querySelectorAll('[data-select-months]').forEach(b=>{const active=Number(b.dataset.selectMonths)===months;b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active))});
}
function renderProductSmartForm(){
  if(!current)return;
  const holder=$('productSmartOrder');
  if(!holder)return;
  const signature=[String(current.id),language(),selectedKind||'base'].join(':');
  if(holder.dataset.smartSignature===signature)return;
  const preserved=readSmartInputs(holder);
  holder.innerHTML=smartFormHtml(current,readMonths(),preserved,'product');
  holder.dataset.smartSignature=signature;
}
function checkedProductInfo(){
  const holder=$('productSmartOrder');
  const result=validateSmartInfo(current,readMonths(),readSmartInputs(holder));
  holder?.querySelectorAll('[aria-invalid="true"]').forEach(el=>el.removeAttribute('aria-invalid'));
  if(!result.ok){
    const field=holder?.querySelector('[data-smart-field="'+result.key+'"]');
    field?.setAttribute('aria-invalid','true');
    field?.focus();
    toast(result.error);
    return null;
  }
  return result.info;
}
function orderProductDirectly(){
  if(!current||current.is_active===false)return;
  const months=readMonths();
  if(isServiceProduct(current)&&months==null){
    toast(language()==='en'?'Choose a service and package first':'اختار نوع الخدمة والباقة أولاً');return;
  }
  const info=checkedProductInfo();if(info===null)return;
  const phone=cleanPhone(settings.whatsapp||CONFIG.fallbackWhatsApp||'');
  if(!phone){toast(t('errors.noWhatsapp'));return;}
  const en=language()==='en';
  const unit=priceOf(current,months);
  const option=months!=null?monthLabel(months):durationText(current);
  const unitText=unit>0?money(unit):txt('ask');
  const totalText=unit>0?money(unit*qty):txt('ask');
  const lines=[
    t('wa.productHello'),'',
    (en?'Product: ':'المنتج: ')+nameOf(current),
    option?(isServiceProduct(current)?(en?'Service package: ':'الباقة: '):(en?'Duration: ':'المدة: '))+option:null,
    (en?'Quantity: ':'الكمية: ')+qty,
    (en?'Unit price: ':'ثمن الوحدة: ')+unitText,
    (en?'Estimated total: ':'المجموع التقريبي: ')+totalText,
    ...smartInfoLines(current,months,info),
    '',t('wa.cartFooter')
  ].filter(line=>line!==null);
  const url=whatsappUrl(phone,lines.join('\n'));
  if(url){trackStore('Contact');window.open(url,'_blank','noopener,noreferrer');}
}
function selectMonths(months){selectedMonths=Number(months);updatePrice()}
function renderServiceOptions(){
 const box=$('durationOptions');
 const kinds=[
  ['followers','users','متابعين','Followers'],
  ['subscribers','users','مشتركين','Subscribers'],
  ['likes','heart','إعجابات','Likes'],
  ['views','eye','مشاهدات','Views']
 ];
 const allPacks=variantsOf(current);
 const available=kinds.filter(k=>allPacks.some(v=>v.service_kind===k[0]));
 const tr=k=>language()==='en'?k[3]:k[2];
 const pick=language()==='en'?'Step 1 · Choose a service':'المرحلة 1 · اختار نوع الخدمة';
 const quantity=language()==='en'?'Step 2 · Choose a package':'المرحلة 2 · اختار العدد';
 box.innerHTML='<div class="didg-service-step"><h3>'+esc(pick)+'</h3><div class="didg-service-types">'+
   available.map(k=>'<button type="button" class="didg-service-type'+(k[0]===selectedKind?' selected':'')+'" data-select-kind="'+esc(k[0])+'" aria-pressed="'+String(k[0]===selectedKind)+'"><span class="didg-kind-icon" aria-hidden="true">'+uiIcon(k[1])+'</span>'+esc(tr(k))+'</button>').join('')+
  '</div></div>'+
  '<div class="didg-service-step"><h3>'+esc(quantity)+'</h3>'+
  (!selectedKind?'<p class="didg-service-hint">'+esc(language()==='en'?'Choose your service type first':'أولاً اختار نوع الخدمة من الفوق')+'</p>':
   '<div class="didg-service-grid">'+allPacks.filter(v=>v.service_kind===selectedKind).map(v=>
     '<button type="button" class="didg-duration-opt" data-select-months="'+Number(v.months)+'" aria-pressed="false"><b>'+Number(v.service_count).toLocaleString('en-US')+'</b><span>'+esc(money(v.price))+'</span></button>').join('')+'</div>')+'</div>';
}
function render(){
  $('browseLink').textContent=txt('back');
  $('breadcrumbs').innerHTML=`<a href="./index.html">${esc(txt('home'))}</a> / <span>${esc(txt('products'))}</span>`;
  $('cartHeading').textContent=t('cart.title');$('footerBrowse').textContent=txt('footer');$('year').textContent=new Date().getFullYear();
  if(!current)return;
  document.title=`${nameOf(current)} | DidgStore`;
  $('productState').hidden=true;$('detailShell').hidden=false;$('longSection').hidden=false;
  $('detailCategory').textContent=categoryName(current);$('imageCategory').textContent=categoryName(current);
  $('detailName').textContent=nameOf(current);$('detailShort').textContent='';
  $('detailMedia').innerHTML=current.image_url?productImageHTML(current,"didg-real-product-image",nameOf(current)):`<div class="didg-product-art" style="${artStyle(current)}">${artHTML(current,false)}</div>`;
  $('detailNote').textContent=txt('note');$('qtyLabel').textContent=txt('quantity');
  $('addToCartText').textContent=txt('add');$('orderWhatsAppText').textContent=txt('directWhatsApp');$('totalLabel').textContent=txt('total');
  $('durationPicker').hidden=!hasVariants(current);$('durationHeading').textContent=txt('duration');$('durationHint').textContent=txt('hint');
  $('durationOptions').classList.toggle('didg-service-packs',isServiceProduct(current));
  if(isServiceProduct(current)){
    $('durationHeading').textContent=language()==='en'?'Pick a service and package':'اختار الخدمة والعدد';
    $('durationHint').textContent=language()==='en'?'Final price updates after selection':'الثمن كيتبدل مباشرة حسب الباقة';
    renderServiceOptions();
  } else if(hasVariants(current)) {
    $('durationOptions').innerHTML=variantsOf(current).map(v=>'<button type="button" class="didg-duration-opt" data-select-months="'+Number(v.months)+'" aria-pressed="false"><b>'+esc(monthLabel(v.months))+'</b><span>'+esc(v.price>0?money(v.price):txt('ask'))+'</span></button>').join('');
  }
  renderProductSmartForm();
  updatePrice();
  $('descriptionHeading').textContent=txt('description');$('descriptionLabel').textContent=txt('descriptionLabel');
  const preview=desc(current,false);const full=desc(current,true);
  $('descriptionPreview').textContent=preview;
  $('longDescription').textContent=full;
  const canExpand=full.trim()!==preview.trim()&&Boolean(full.trim());
  $('toggleDescription').hidden=!canExpand;
  $('toggleDescription').textContent=txt('full');
  $('toggleDescription').setAttribute('aria-expanded','false');
  $('longDescription').hidden=true;
  $('relatedHeading').textContent=txt('related');$('moreProducts').textContent=txt('browse');
  const related=products.filter(p=>p.is_active!==false&&p.id!==current.id&&p.category_id===current.category_id).slice(0,4);
  $('relatedSection').hidden=related.length===0;
  $('relatedGrid').innerHTML=related.map(p=>`<a class="didg-related-card" href="${esc(productPageUrl(p.id))}" style="${artStyle(p)}"><div class="didg-related-picture">${p.image_url?productImageHTML(p,"",nameOf(p)):`<span>${uiIcon(p.visual==='games'?'gamepad':p.visual==='ai'?'cpu':p.visual==='social'?'users':'package')}</span>`}</div><b>${esc(nameOf(p))}</b><small>${esc(priceText(p))}</small></a>`).join('');
}
async function init(){
  initModals();initLanguage();hydrateIcons();
  document.addEventListener('didgstore:languagechange',()=>{render();hydrateIcons()});
  $('durationOptions').addEventListener('click',e=>{
    const kind=e.target.closest('[data-select-kind]');
    if(kind&&isServiceProduct(current)){selectedKind=kind.dataset.selectKind;selectedMonths=null;renderServiceOptions();updatePrice();return;}
    const pick=e.target.closest('[data-select-months]');if(pick)selectMonths(pick.dataset.selectMonths);
  });
  $('qtyMinus').addEventListener('click',()=>{qty=Math.max(1,qty-1);updatePrice()});
  $('qtyPlus').addEventListener('click',()=>{qty=Math.min(25,qty+1);updatePrice()});
  $('orderWhatsApp').addEventListener('click',orderProductDirectly);
  $('productSmartOrder').addEventListener('input',e=>{e.target.closest('[data-smart-field]')?.removeAttribute('aria-invalid')});
  $('addToCart').addEventListener('click',()=>{
    if(isServiceProduct(current)&&readMonths()==null){toast(language()==='en'?'Choose a service and a package':'اختار نوع الخدمة والباقة أولاً');return;}
    const info=checkedProductInfo();if(info===null)return;
    if(cartWidget.add(current.id,readMonths(),qty,info))cartWidget.open();
  });
  $('toggleDescription').addEventListener('click',()=>{
    const expanded=$('toggleDescription').getAttribute('aria-expanded')==='true';
    $('longDescription').hidden=expanded;
    $('toggleDescription').setAttribute('aria-expanded',String(!expanded));
    $('toggleDescription').textContent=txt(expanded?'full':'less');
  });
  try{
    const id=new URL(location.href).searchParams.get('id');if(!id){$('productState').textContent=txt('notFound');return}
    await initDb();[products,categories,settings]=await Promise.all([getProducts(),getCategories(),getSettings()]);
    current=products.find(p=>String(p.id)===id&&p.is_active!==false);
    if(!current){$('productState').textContent=txt('notFound');return}
    selectedMonths=hasVariants(current)&&!isServiceProduct(current)?variantsOf(current)[0].months:null;
    selectedKind=null;
    cartWidget.count();render();hydrateIcons();trackStore('ViewContent');
  }catch(error){console.error(error);$('productState').textContent=txt('failed')}
}
init();

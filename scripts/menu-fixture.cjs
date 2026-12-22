// Stable cart math and category ordering, independent of live prices and availability.
const menu=require('../src/data/preview-menu.json').map(x=>({
  ...x,image:'/restaurant/bun-cha.jpg',sale:({'1':11.5,'3':10.9,'5':3.9})[x.id]??null,optionGroups:[],i18n:null
}));
for(let i=0;i<15;i++){
  menu.push({...menu[1],name:'Món thử '+i,id:'fixture-'+i,category:'Test '+i});
}
module.exports=menu;

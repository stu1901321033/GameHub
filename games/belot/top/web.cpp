#include "belot_api.cpp"
extern "C" int bl_load(){ return belot_models_load("/m"); }
// v: светове, първи, точки С-Ю, И-З, висящи, seed, брой обяви, обяви..., за всяко място какво е казал (бит 0 каре, бит n поредица от n),
// брой карти, карти... (+32, ако с картата е казан белот), 32 карти по реда на раздаване. Връща карта или < 0.
// out: брой, после карта и стойност (хилядни от точка) за всяка разгледана карта.
// Истинските карти служат само да се повтори играта по правилата; търсенето получава publicState, тоест ръката на играча и чутото.
extern "C" int bl_ask(const int*v,int*out){
 *out=0;
 int worlds=*v++,f=*v++,sn=*v++,ew=*v++,h=*v++,seed=*v++; int nb=*v++; const int*b=v; v+=nb; const int*said=v; v+=4; int np=*v++; const int*p=v; v+=np;
 std::array<int,32>d; for(auto&x:d)x=*v++;
 try{ Round r(d,f,h); for(int i=0;i<nb;i++) if(int(r.bids().size())<=i) r.bid(indexToBid(b[i]));
  int me=(f+nb)&3; if(r.decision()==Round::Decision::kBid) return -3;
  auto fix=[&]{ while(r.decision()==Round::Decision::kAnnounce){ std::vector<Announce> all=chooseDeclarations(r.offeredAnnounces()),out; const int m=said[r.toMove()]; const bool open=m<0;
    for(const auto&a:all){ const Mask c=announceCards(a); const int n=popcount(c); const bool four=(c&(c>>8)&(c>>16)&(c>>24)&255u)!=0; if(open||(m>>(four?0:n)&1)) out.push_back(a); }
    r.declare(out); } };
  fix(); (void)me;
  for(int i=0;i<np;i++){ const int c=p[i]&31; if(int(r.plays().size())>i){ if(r.plays()[i].second.first!=c) return -2; continue; } r.play(c,(p[i]&32)&&beloteAllowed(r.hand(r.toMove()),r.contract(),r.trick(),c)); fix(); }
  if(int(r.plays().size())>np) return r.plays()[np].second.first;
  if(r.finished()) return -4;
  const int s=r.toMove(); auto o=searchOptions(1,seed); o.worlds=worlds; NeuralSuite*q[3]={&o.suit_models,&o.nt_models,&o.at_models}; for(auto*x:q) if(!x->q) o.q_blend=0;
  const SearchResult z=searchCard(publicState(r,s,sn,ew),o); int*q2=out+1; for(const auto&[c,x]:z.values){ *q2++=c; *q2++=int(x*1000); ++*out; }
  return z.card;
 }catch(const std::exception&e){ return -1; } }

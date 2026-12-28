"use strict";
/* DPR EPSG:3310 (NAD83 / California Albers) to EPSG:3857 tiles.
   Ellipsoidal inverse Albers equations, Snyder (USGS PP 1395).
   NAD83 to WGS84 uses the conventional near-equivalent geographic datum
   at this section-scale display; no parcel-level precision is implied. */
globalThis.PurBasemap=(()=>{
  const R=6378137,rad=Math.PI/180,e2=1-(1-1/298.257222101)**2,e=Math.sqrt(e2);
  const q=p=>{const s=Math.sin(p);return (1-e2)*(s/(1-e2*s*s)-Math.log((1-e*s)/(1+e*s))/(2*e));};
  const m=p=>Math.cos(p)/Math.sqrt(1-e2*Math.sin(p)**2);
  const p1=34*rad,p2=40.5*rad,n=(m(p1)**2-m(p2)**2)/(q(p2)-q(p1)),C=m(p1)**2+n*q(p1),rho0=R*Math.sqrt(C)/n;
  const origin=Math.PI*R,world=2*origin,W=740,H=730,maxTileZoom=16;
  const baseURL="https://basemap.nationalmap.gov/arcgis/rest/services/";
  const services={relief:"USGSShadedReliefOnly",topo:"USGSTopo",imagery:"USGSImageryOnly"};
  const transformed=new WeakMap();
  function toMercator([x,y]){
    if(!Number.isFinite(x)||!Number.isFinite(y))throw Error("Invalid section coordinates");
    const dy=rho0-(y+4000000),rho=Math.hypot(x,dy),theta=Math.atan2(x,dy);
    const Q=(C-(rho*n/R)**2)/n;
    let p=Math.asin(Math.max(-1,Math.min(1,Q/2)));
    for(let i=0;i<10;i++){
      const s=Math.sin(p),d=2*(1-e2)*Math.cos(p)/(1-e2*s*s)**2;
      const delta=(q(p)-Q)/d;p-=delta;if(Math.abs(delta)<1e-13)break;
    }
    const lon=-120*rad+theta/n;
    return [R*lon,R*Math.log(Math.tan(Math.PI/4+p/2))];
  }
  function projectGeo(geo){
    if(transformed.has(geo))return transformed.get(geo);
    const polygon=c=>c.map(ring=>ring.map(toMercator));
    const result={type:"FeatureCollection",features:geo.features.map(f=>{
      const g=f.geometry;
      if(g.type!=="Polygon"&&g.type!=="MultiPolygon")throw Error("Unsupported section geometry");
      return {...f,geometry:{type:g.type,coordinates:g.type==="Polygon"?polygon(g.coordinates):g.coordinates.map(polygon)}};
    })};
    transformed.set(geo,result);return result;
  }
  function tileURL(mode,z,y,x){
    if(!Object.hasOwn(services,mode)||!Number.isInteger(z)||z<0||z>maxTileZoom||
       !Number.isInteger(x)||!Number.isInteger(y)||x<0||y<0||x>=2**z||y>=2**z)throw Error("Invalid basemap tile");
    return baseURL+services[mode]+"/MapServer/tile/"+z+"/"+y+"/"+x;
  }
  function tileGrid(projection,t,mode){
    if(mode==="none")return [];
    const requested=Math.max(0,Math.min(maxTileZoom,Math.round(Math.log2(world*projection.scale()*t.k/256))));
    // USGS relief currently publishes level 8 and 10 tiles in California,
    // but level 9 returns HTTP 404. Overzoom the available level 8 cache.
    const z=mode==="relief"&&requested===9?8:requested;
    const span=world/2**z;
    const a=projection.invert([t.invertX(0),t.invertY(0)]),b=projection.invert([t.invertX(W),t.invertY(H)]);
    const xs=Math.max(0,Math.floor((a[0]+origin)/span)),xe=Math.min(2**z-1,Math.floor((b[0]+origin)/span));
    const ys=Math.max(0,Math.floor((origin-a[1])/span)),ye=Math.min(2**z-1,Math.floor((origin-b[1])/span));
    if((xe-xs+1)*(ye-ys+1)>64)throw Error("Unexpected basemap tile count");
    const tiles=[];
    for(let y=ys;y<=ye;y++)for(let x=xs;x<=xe;x++){
      const p=projection([-origin+x*span,origin-y*span]);
      tiles.push({mode,key:mode+":"+z+":"+x+":"+y,href:tileURL(mode,z,y,x),fallback:mode==="relief"?tileURL("topo",z,y,x):null,x:t.applyX(p[0]),y:t.applyY(p[1]),size:span*projection.scale()*t.k});
    }
    return tiles;
  }
  function create(svg,rawGeo,{mode,initial,changed,loading}){
    const geo=projectGeo(rawGeo),projection=d3.geoIdentity().reflectY(true).fitExtent([[26,30],[714,700]],geo),path=d3.geoPath(projection);
    const tileLayer=svg.append("g").attr("class","pur-basemap-tiles").attr("aria-hidden","true");
    const layer=svg.append("g").attr("class","pur-section-layer");
    let transform=d3.zoomIdentity,basemap=mode,disposed=false;
    // Allow zoom out for geographic context, yet avoid leaving the county entirely.
    const maxK=Math.max(2,Math.min(192,2**(maxTileZoom+1)*256/(world*projection.scale())));
    function tileState(){
      if(disposed)return;
      const images=tileLayer.selectAll("image");
      const failed=images.filter(function(){return this.classList.contains("tile-error")}).size();
      const fallback=images.filter(function(){return this.classList.contains("tile-fallback")}).size();
      loading(basemap==="none"?"Basemap off.":failed?"Some basemap tiles are unavailable; section data remain visible.":fallback?"Missing relief tiles use muted street/terrain context.":"");
    }
    function refresh(){
      if(disposed)return;
      layer.attr("transform",transform.toString());
      const tiles=tileGrid(projection,transform,basemap);
      const images=tileLayer.selectAll("image").data(tiles,d=>d.key).join(
        enter=>enter.append("image").attr("class",d=>"pur-basemap-tile"+(d.mode==="relief"?" relief-tile":"")).attr("href",d=>d.href).attr("preserveAspectRatio","none")
          .on("error",function(_,d){
            const node=d3.select(this);
            if(d.fallback&&!node.classed("tile-fallback")){
              node.classed("tile-fallback",true).attr("href",d.fallback);tileState();return;
            }
            node.classed("tile-error",true);tileState();
          })
          .on("load",function(){d3.select(this).classed("tile-error",false);tileState();}),
        update=>update,
        exit=>exit.remove()
      );
      images.attr("x",d=>d.x).attr("y",d=>d.y).attr("width",d=>d.size+.25).attr("height",d=>d.size+.25);
      tileState();
      changed(transform.k,maxK);
    }
    const zoom=d3.zoom().extent([[0,0],[W,H]])
      .scaleExtent([.75,maxK]).translateExtent([[-W*.6,-H*.6],[W*1.6,H*1.6]])
      .filter(event=>!event.button&&(!event.ctrlKey||event.type==="wheel"))
      .clickDistance(5)
      .on("zoom",event=>{transform=event.transform;refresh();});
    svg.call(zoom);
    svg.call(zoom.transform,initial??d3.zoomIdentity);
    function fit(feature){
      if(!feature){svg.call(zoom.transform,d3.zoomIdentity);return;}
      const [[x0,y0],[x1,y1]]=path.bounds(feature);
      const k=Math.max(.75,Math.min(maxK,.72/Math.max((x1-x0)/W,(y1-y0)/H)));
      const t=d3.zoomIdentity.translate(W/2,H/2).scale(k).translate(-(x0+x1)/2,-(y0+y1)/2);
      svg.call(zoom.transform,t);
    }
    return {geo,layer,path,refresh,transform:()=>transform,mode:next=>{basemap=next;refresh();},scale:factor=>svg.call(zoom.scaleBy,factor),pan:(x,y)=>svg.call(zoom.translateBy,x/transform.k,y/transform.k),fit,destroy:()=>{disposed=true;svg.interrupt().on(".zoom",null);}};
  }
  return {toMercator,projectGeo,tileURL,tileGrid,create};
})();

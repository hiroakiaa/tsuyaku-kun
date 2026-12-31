const pixelDifference=(a,b,offset=0)=>{
  let sum=0, changed=0;
  for (let i=0;i<a.length;i++) {
    const difference=Math.abs(a[i]-b[i]-offset);
    sum+=difference;
    if (difference>=22) changed++;
  }
  return {average:sum/a.length,changed:changed/a.length};
};

export function boardMotion({settleMs=2400,minIntervalMs=10000}={}) {
  let previous, reference, stableSince, capturedAt=-Infinity, moving=false;
  return (pixels, now)=>{
    if (!pixels.length) return false;
    const change=previous && pixelDifference(pixels,previous);
    if (!change || change.average>2 || change.changed>.006) {
      moving=!!previous;
      stableSince=now;
    }
    previous=pixels;
    if (now-stableSince<settleMs || now-capturedAt<minIntervalMs) return false;
    if (reference) {
      const offset=pixels.reduce((sum,pixel,index)=>sum+pixel-reference[index],0)/pixels.length;
      const difference=pixelDifference(pixels,reference,offset);
      if (difference.changed<.006 || difference.changed>.58 || !moving && difference.average<.85) return false;
    }
    reference=pixels;
    capturedAt=now;
    moving=false;
    return true;
  };
}

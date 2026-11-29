// The held plate may be released above the real tabletop, at standing hand height.
// It then settles onto the original surface; the table and player height stay fixed.
export function withinFoodPlacement(point,surface,eye=1.52){
 return point.x>=surface.minX-.16&&point.x<=surface.maxX+.16&&point.z>=surface.minZ-.16&&point.z<=surface.maxZ+.16&&point.y>=surface.y-.18&&point.y<=Math.max(surface.y+.7,eye-.2);
}

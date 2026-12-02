// Match the existing OCR payload limit without reducing page dimensions again.
export function encodeOcrImage(canvas){
 for(const quality of [.9,.75,.6,.45]){const image=canvas.toDataURL('image/jpeg',quality).split(',')[1];if(image?.length&&image.length<=2800000)return image;}
 throw Error('読み取り用の画像を調整できませんでした。小さい画像を選んでください。');
}

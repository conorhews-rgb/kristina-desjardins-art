// Lifts foreground subjects from an image with Apple's Vision; writes one mask per instance
import Vision; import CoreImage; import AppKit
let a=CommandLine.arguments
let ci=CIImage(contentsOf:URL(fileURLWithPath:a[1]))!
let h=VNImageRequestHandler(ciImage:ci); let r=VNGenerateForegroundInstanceMaskRequest()
try h.perform([r])
guard let o=r.results?.first else { print("none"); exit(0) }
let c=CIContext()
for i in o.allInstances {
  let b=try o.generateScaledMaskForImage(forInstances:[i],from:h)
  let m=CIImage(cvPixelBuffer:b)
  try c.writePNGRepresentation(of:m,to:URL(fileURLWithPath:"\(a[2])-\(i).png"),format:.L8,colorSpace:CGColorSpace(name:CGColorSpace.linearGray)!)
  print(a[2],i)
}

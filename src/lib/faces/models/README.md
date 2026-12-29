# Face models

Both come from the [OpenCV Model Zoo](https://github.com/opencv/opencv_zoo) and run in the browser.

| File            | Model                            | What it does                        | Licence                        |
| --------------- | -------------------------------- | ----------------------------------- | ------------------------------ |
| `find.onnx`     | YuNet (`face_detection_yunet`)   | Finds faces and five points in each | MIT, `find.LICENSE`            |
| `describe.onnx` | SFace (`face_recognition_sface`) | Turns a face into 128 numbers       | Apache 2.0, `describe.LICENSE` |

Changed from the originals: `find.onnx` takes a picture of any size, and the weights of `describe.onnx` are stored in 8 bits, which makes it 10 MB instead of 39 MB.

With another model, or one that was changed again, all saved faces have to be made again. Raise `version` in `src/lib/server/faces/pack.ts`.

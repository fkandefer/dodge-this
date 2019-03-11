using System.Collections;
using System.Collections.Generic;
using UnityEngine;

public class LauncherController : MonoBehaviour
{
    public GameObject prefab;
    public float creationTime;


    private float nextTime;

    // Start is called before the first frame update
    void Start()
    {
        nextTime = Time.time + creationTime;
    }

    // Update is called once per frame
    void Update()
    {
        if (nextTime <= Time.time)
        {
            nextTime = Time.time + creationTime;
            Instantiate(prefab, transform.position, transform.rotation);
        }
    }
}
